import { Injectable, Inject, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, asc, count, eq, ne, sql } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { slugify } from '../common/slug.util';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>) {}

  toCategoryItem(c: schema.Category) {
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      tag: c.tag,
      subtitle: c.subtitle,
      image: c.image,
      featured: c.featured,
    };
  }

  async list(featuredOnly = false) {
    const rows = await this.db
      .select({
        category: schema.categories,
        productCount: sql<number>`count(${schema.products.id}) filter (where ${schema.products.isActive} = true)`.mapWith(Number),
      })
      .from(schema.categories)
      .leftJoin(schema.products, eq(schema.products.categoryId, schema.categories.id))
      .where(featuredOnly ? eq(schema.categories.featured, true) : undefined)
      .groupBy(schema.categories.id)
      .orderBy(asc(schema.categories.createdAt));

    return { items: rows.map((r) => ({ ...this.toCategoryItem(r.category), productCount: r.productCount })) };
  }

  /** plain list (no counts) used by bootstrap */
  async listItems() {
    const rows = await this.db.select().from(schema.categories).orderBy(asc(schema.categories.createdAt));
    return rows.map((c) => this.toCategoryItem(c));
  }

  async findByName(name: string): Promise<schema.Category | undefined> {
    const [row] = await this.db
      .select()
      .from(schema.categories)
      .where(sql`lower(${schema.categories.name}) = ${name.trim().toLowerCase()}`)
      .limit(1);
    return row;
  }

  private async uniqueSlug(name: string, excludeId?: string): Promise<string> {
    const base = slugify(name);
    let candidate = base;
    for (let i = 2; i < 1000; i++) {
      const [hit] = await this.db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(and(eq(schema.categories.slug, candidate), excludeId ? ne(schema.categories.id, excludeId) : undefined))
        .limit(1);
      if (!hit) return candidate;
      candidate = `${base}-${i}`;
    }
    throw new ConflictException('Could not generate a unique slug');
  }

  async create(dto: CreateCategoryDto) {
    if (await this.findByName(dto.name)) throw new ConflictException('A category with this name already exists');
    const [row] = await this.db
      .insert(schema.categories)
      .values({
        name: dto.name.trim(),
        slug: await this.uniqueSlug(dto.name),
        tag: dto.tag.trim(),
        subtitle: dto.subtitle?.trim() || null,
        image: dto.image,
        featured: dto.featured ?? true,
      })
      .returning();
    return { category: this.toCategoryItem(row) };
  }

  /**
   * Rename cascades automatically: products reference categoryId and read the name via join.
   * Story highlights store the category name as text, so they are updated here.
   */
  async update(id: string, dto: UpdateCategoryDto) {
    const current = await this.db.query.categories.findFirst({ where: eq(schema.categories.id, id) });
    if (!current) throw new NotFoundException('Category not found');

    const set: Partial<schema.Category> = { updatedAt: new Date() };
    const renamed = dto.name !== undefined && dto.name.trim() !== current.name;

    if (renamed) {
      const clash = await this.findByName(dto.name!);
      if (clash && clash.id !== id) throw new ConflictException('A category with this name already exists');
      set.name = dto.name!.trim();
      set.slug = await this.uniqueSlug(dto.name!, id);
    }
    if (dto.tag !== undefined) set.tag = dto.tag.trim();
    if (dto.subtitle !== undefined) set.subtitle = dto.subtitle.trim() || null;
    if (dto.image !== undefined) set.image = dto.image;
    if (dto.featured !== undefined) set.featured = dto.featured;

    const row = await this.db.transaction(async (tx) => {
      const [updated] = await tx.update(schema.categories).set(set).where(eq(schema.categories.id, id)).returning();
      if (renamed) {
        await tx
          .update(schema.storyHighlights)
          .set({ targetCategory: updated.name, updatedAt: new Date() })
          .where(eq(schema.storyHighlights.targetCategory, current.name));
      }
      return updated;
    });
    return { category: this.toCategoryItem(row) };
  }

  async remove(id: string, reassignTo?: string) {
    const current = await this.db.query.categories.findFirst({ where: eq(schema.categories.id, id) });
    if (!current) throw new NotFoundException('Category not found');

    const [{ n }] = await this.db
      .select({ n: count() })
      .from(schema.products)
      .where(eq(schema.products.categoryId, id));

    if (n > 0 && !reassignTo) {
      throw new ConflictException(`Category has ${n} product(s). Pass ?reassignTo=<categoryId> to move them first.`);
    }
    if (reassignTo) {
      if (reassignTo === id) throw new BadRequestException('Cannot reassign to the same category');
      const target = await this.db.query.categories.findFirst({ where: eq(schema.categories.id, reassignTo) });
      if (!target) throw new NotFoundException('Target category not found');
    }

    await this.db.transaction(async (tx) => {
      if (reassignTo) {
        await tx.update(schema.products).set({ categoryId: reassignTo, updatedAt: new Date() }).where(eq(schema.products.categoryId, id));
      }
      // stories that targeted the deleted category fall back to "All"
      await tx
        .update(schema.storyHighlights)
        .set({ targetCategory: 'All', updatedAt: new Date() })
        .where(eq(schema.storyHighlights.targetCategory, current.name));
      await tx.delete(schema.categories).where(eq(schema.categories.id, id));
    });
    return { deleted: true };
  }
}
