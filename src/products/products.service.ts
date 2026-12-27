import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, desc, eq, ne, or, ilike, sql, count, SQL } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { CategoriesService } from '../categories/categories.service';
import { AppManagementService } from '../app-management/app-management.service';
import { escapeLike } from '../common/slug.util';
import { normalizeStock } from '../stock/stock.util';
import { toProductDto } from './product.mapper';
import { AdminListProductsQueryDto, CreateProductDto, ListProductsQueryDto, UpdateProductDto } from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly categories: CategoriesService,
    private readonly settings: AppManagementService,
  ) {}

  private baseSelect() {
    return this.db
      .select({ product: schema.products, categoryName: schema.categories.name })
      .from(schema.products)
      .innerJoin(schema.categories, eq(schema.categories.id, schema.products.categoryId));
  }

  private filters(opts: { category?: string; search?: string; activeOnly: boolean; inStockOnly?: boolean }): SQL | undefined {
    const conds: (SQL | undefined)[] = [];
    if (opts.activeOnly) conds.push(eq(schema.products.isActive, true));

    if (opts.category && opts.category.trim().toLowerCase() !== 'all') {
      const c = opts.category.trim().toLowerCase();
      conds.push(or(sql`lower(${schema.categories.name}) = ${c}`, eq(schema.categories.slug, c)));
    }
    if (opts.search?.trim()) {
      const like = `%${escapeLike(opts.search.trim())}%`;
      conds.push(
        or(
          ilike(schema.products.name, like),
          ilike(schema.products.mobileName, like),
          ilike(schema.products.fabric, like),
          ilike(schema.products.description, like),
          ilike(schema.categories.name, like),
        ),
      );
    }
    if (opts.inStockOnly) {
      conds.push(sql`exists (select 1 from jsonb_each_text(${schema.products.stockBySize}) e where e.value::int > 0)`);
    }
    return and(...conds);
  }

  /* ---------------- public ---------------- */
  async listPublic(q: ListProductsQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 50;
    const where = this.filters({ category: q.category, search: q.search, activeOnly: true, inStockOnly: q.inStockOnly });

    const [rows, [{ total }]] = await Promise.all([
      this.baseSelect().where(where).orderBy(desc(schema.products.createdAt), desc(schema.products.id)).limit(limit).offset((page - 1) * limit),
      this.db
        .select({ total: count() })
        .from(schema.products)
        .innerJoin(schema.categories, eq(schema.categories.id, schema.products.categoryId))
        .where(where),
    ]);

    return { items: rows.map((r) => toProductDto(r.product, r.categoryName)), total, page, limit };
  }

  /** All active products (storefront bootstrap) */
  async listAllActive() {
    const rows = await this.baseSelect()
      .where(eq(schema.products.isActive, true))
      .orderBy(desc(schema.products.createdAt), desc(schema.products.id));
    return rows.map((r) => toProductDto(r.product, r.categoryName));
  }

  async getPublic(id: number) {
    const [row] = await this.baseSelect().where(and(eq(schema.products.id, id), eq(schema.products.isActive, true))).limit(1);
    if (!row) throw new NotFoundException('Product not found');

    const sameCategory = await this.baseSelect()
      .where(and(eq(schema.products.isActive, true), eq(schema.products.categoryId, row.product.categoryId), ne(schema.products.id, id)))
      .orderBy(desc(schema.products.createdAt))
      .limit(4);
    let related = sameCategory;
    if (related.length < 4) {
      const exclude = [id, ...related.map((r) => r.product.id)];
      const filler = await this.baseSelect()
        .where(and(eq(schema.products.isActive, true), sql`${schema.products.id} not in (${sql.join(exclude.map((x) => sql`${x}`), sql`, `)})`))
        .orderBy(desc(schema.products.createdAt))
        .limit(4 - related.length);
      related = [...related, ...filler];
    }

    return {
      product: toProductDto(row.product, row.categoryName),
      related: related.map((r) => toProductDto(r.product, r.categoryName)),
    };
  }

  /* ---------------- admin ---------------- */
  async listAdmin(q: AdminListProductsQueryDto) {
    const where = this.filters({ category: q.category, search: q.search, activeOnly: !q.includeInactive });
    const rows = await this.baseSelect().where(where).orderBy(desc(schema.products.createdAt), desc(schema.products.id));
    return { items: rows.map((r) => toProductDto(r.product, r.categoryName)), total: rows.length };
  }

  private cleanStrings(arr?: string[]) {
    return (arr ?? []).map((s) => s.trim()).filter(Boolean);
  }

  async create(dto: CreateProductDto) {
    const category = await this.categories.findByName(dto.category);
    if (!category) throw new BadRequestException(`Category "${dto.category}" does not exist`);

    const settings = await this.settings.getSettings();
    const gallery = this.cleanStrings(dto.galleryImages);

    let sizes = this.cleanStrings(dto.sizes);
    if (!sizes.length) sizes = dto.stockBySize ? Object.keys(dto.stockBySize) : [];
    if (!sizes.length) sizes = ['Free Size'];
    const stock = normalizeStock(sizes, dto.stockBySize ?? {});

    const [row] = await this.db
      .insert(schema.products)
      .values({
        name: dto.name.trim(),
        mobileName: dto.mobileName?.trim() || null,
        categoryId: category.id,
        price: dto.price.toFixed(2),
        priceLKR: dto.priceLKR ?? Math.round(dto.price * settings.exchangeRateLKR),
        fabric: dto.fabric?.trim() ?? '',
        description: dto.description ?? '',
        image1: dto.image1,
        image2: gallery[0] ?? dto.image1,
        galleryImages: gallery,
        descriptionImages: this.cleanStrings(dto.descriptionImages),
        sizes,
        stockBySize: stock,
      })
      .returning();
    return { product: toProductDto(row, category.name) };
  }

  async update(id: number, dto: UpdateProductDto) {
    const current = await this.db.query.products.findFirst({ where: eq(schema.products.id, id) });
    if (!current) throw new NotFoundException('Product not found');

    const set: Partial<schema.Product> = { updatedAt: new Date() };

    if (dto.category !== undefined) {
      const category = await this.categories.findByName(dto.category);
      if (!category) throw new BadRequestException(`Category "${dto.category}" does not exist`);
      set.categoryId = category.id;
    }
    if (dto.name !== undefined) set.name = dto.name.trim();
    if (dto.mobileName !== undefined) set.mobileName = dto.mobileName.trim() || null;
    if (dto.price !== undefined) {
      set.price = dto.price.toFixed(2);
      if (dto.priceLKR === undefined) {
        const settings = await this.settings.getSettings();
        set.priceLKR = Math.round(dto.price * settings.exchangeRateLKR);
      }
    }
    if (dto.priceLKR !== undefined) set.priceLKR = dto.priceLKR;
    if (dto.fabric !== undefined) set.fabric = dto.fabric.trim();
    if (dto.description !== undefined) set.description = dto.description;
    if (dto.descriptionImages !== undefined) set.descriptionImages = this.cleanStrings(dto.descriptionImages);
    if (dto.isActive !== undefined) set.isActive = dto.isActive;

    // images: image2 is always derived
    const image1 = dto.image1 ?? current.image1;
    const gallery = dto.galleryImages !== undefined ? this.cleanStrings(dto.galleryImages) : current.galleryImages;
    if (dto.image1 !== undefined) set.image1 = dto.image1;
    if (dto.galleryImages !== undefined) set.galleryImages = gallery;
    set.image2 = gallery[0] ?? image1;

    if (dto.sizes !== undefined || dto.stockBySize !== undefined) {
      const sizes = dto.sizes !== undefined ? this.cleanStrings(dto.sizes) : current.sizes;
      if (!sizes.length) throw new BadRequestException('A product needs at least one size');
      set.sizes = sizes;
      set.stockBySize = normalizeStock(sizes, { ...current.stockBySize, ...(dto.stockBySize ?? {}) });
    }

    const [row] = await this.db.update(schema.products).set(set).where(eq(schema.products.id, id)).returning();
    const category = await this.db.query.categories.findFirst({ where: eq(schema.categories.id, row.categoryId) });
    return { product: toProductDto(row, category!.name) };
  }

  /** Soft-delete (isActive=false) when order history references the product, hard delete otherwise. */
  async remove(id: number) {
    const current = await this.db.query.products.findFirst({ where: eq(schema.products.id, id) });
    if (!current) throw new NotFoundException('Product not found');

    const [{ n }] = await this.db.select({ n: count() }).from(schema.orderItems).where(eq(schema.orderItems.productId, id));
    if (n > 0) {
      await this.db.update(schema.products).set({ isActive: false, updatedAt: new Date() }).where(eq(schema.products.id, id));
      return { deleted: true, archived: true };
    }
    await this.db.delete(schema.products).where(eq(schema.products.id, id));
    return { deleted: true };
  }
}
