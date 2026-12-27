import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { asc, desc, eq } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { toProductDto } from '../products/product.mapper';
import { getStockStatus, getTotalStock } from './stock.util';
import { AdminStockQueryDto, UpdateStockDto } from './dto/stock.dto';

@Injectable()
export class StockService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>) {}

  async list(q: AdminStockQueryDto) {
    const rows = await this.db
      .select({ product: schema.products, categoryName: schema.categories.name })
      .from(schema.products)
      .innerJoin(schema.categories, eq(schema.categories.id, schema.products.categoryId))
      .where(eq(schema.products.isActive, true))
      .orderBy(desc(schema.products.createdAt), asc(schema.products.id));

    const needle = q.search?.trim().toLowerCase();
    const searched = needle
      ? rows.filter((r) =>
          [r.product.name, r.product.mobileName ?? '', r.product.fabric, r.categoryName].some((s) => s.toLowerCase().includes(needle)),
        )
      : rows;

    const summary = { inStock: 0, lowStock: 0, outOfStock: 0 };
    for (const r of searched) {
      const s = getStockStatus(getTotalStock(r.product.stockBySize));
      if (s === 'in_stock') summary.inStock++;
      else if (s === 'low_stock') summary.lowStock++;
      else summary.outOfStock++;
    }

    const filtered = q.status ? searched.filter((r) => getStockStatus(getTotalStock(r.product.stockBySize)) === q.status) : searched;
    return { items: filtered.map((r) => toProductDto(r.product, r.categoryName)), summary };
  }

  async update(productId: number, dto: UpdateStockDto) {
    const row = await this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(schema.products).where(eq(schema.products.id, productId)).for('update');
      if (!current) throw new NotFoundException('Product not found');

      let sizes = current.sizes;
      let stock = { ...current.stockBySize };

      if (dto.mode === 'set') {
        sizes = dto.sizes!.map((s) => s.trim()).filter(Boolean);
        stock = {};
        for (const size of sizes) {
          const v = (dto.stockBySize ?? {})[size] ?? 0;
          if (!Number.isInteger(v) || v < 0) throw new BadRequestException(`Stock for "${size}" must be a non-negative integer`);
          stock[size] = v;
        }
      } else {
        const deltas = dto.deltaBySize ?? {};
        if (!Object.keys(deltas).length) throw new BadRequestException('deltaBySize is empty');
        for (const [size, delta] of Object.entries(deltas)) {
          if (!sizes.includes(size)) throw new BadRequestException(`Unknown size "${size}" for this product`);
          if (!Number.isInteger(delta)) throw new BadRequestException(`Delta for "${size}" must be an integer`);
          const next = (stock[size] ?? 0) + delta;
          if (next < 0) throw new BadRequestException(`Stock for "${size}" cannot go below 0`);
          stock[size] = next;
        }
      }

      const [updated] = await tx
        .update(schema.products)
        .set({ sizes, stockBySize: stock, updatedAt: new Date() })
        .where(eq(schema.products.id, productId))
        .returning();
      return updated;
    });

    const category = await this.db.query.categories.findFirst({ where: eq(schema.categories.id, row.categoryId) });
    return { product: toProductDto(row, category!.name) };
  }
}
