import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { asc, eq } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { CategoriesService } from '../categories/categories.service';
import { CreateStoryDto, UpdateStoryDto } from './dto/story.dto';

@Injectable()
export class StoriesService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly categories: CategoriesService,
  ) {}

  toStory(s: schema.StoryHighlight) {
    return {
      id: s.id,
      label: s.label,
      title: s.title,
      caption: s.caption,
      image: s.image,
      thumb: s.thumb,
      targetCategory: s.targetCategory,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  async list() {
    const rows = await this.db.select().from(schema.storyHighlights).orderBy(asc(schema.storyHighlights.createdAt));
    return { items: rows.map((s) => this.toStory(s)) };
  }

  /** "All" or an existing category (returns the canonical name) */
  private async resolveTarget(target?: string): Promise<string> {
    const t = (target ?? 'All').trim();
    if (!t || t.toLowerCase() === 'all') return 'All';
    const cat = await this.categories.findByName(t);
    if (!cat) throw new BadRequestException(`targetCategory "${t}" is not "All" or an existing category`);
    return cat.name;
  }

  async create(dto: CreateStoryDto) {
    const [row] = await this.db
      .insert(schema.storyHighlights)
      .values({
        label: dto.label.trim(),
        title: dto.title.trim(),
        caption: dto.caption ?? '',
        image: dto.image,
        thumb: dto.thumb,
        targetCategory: await this.resolveTarget(dto.targetCategory),
      })
      .returning();
    return { story: this.toStory(row) };
  }

  async update(id: string, dto: UpdateStoryDto) {
    const set: Partial<schema.StoryHighlight> = { updatedAt: new Date() };
    if (dto.label !== undefined) set.label = dto.label.trim();
    if (dto.title !== undefined) set.title = dto.title.trim();
    if (dto.caption !== undefined) set.caption = dto.caption;
    if (dto.image !== undefined) set.image = dto.image;
    if (dto.thumb !== undefined) set.thumb = dto.thumb;
    if (dto.targetCategory !== undefined) set.targetCategory = await this.resolveTarget(dto.targetCategory);

    const [row] = await this.db.update(schema.storyHighlights).set(set).where(eq(schema.storyHighlights.id, id)).returning();
    if (!row) throw new NotFoundException('Story not found');
    return { story: this.toStory(row) };
  }

  async remove(id: string) {
    const rows = await this.db.delete(schema.storyHighlights).where(eq(schema.storyHighlights.id, id)).returning({ id: schema.storyHighlights.id });
    if (!rows.length) throw new NotFoundException('Story not found');
    return { deleted: true };
  }
}
