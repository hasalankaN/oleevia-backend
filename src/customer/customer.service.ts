import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { escapeLike } from '../common/slug.util';
import { AdminCustomersQueryDto } from './dto/customer.dto';

@Injectable()
export class CustomerService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>) {}

  async getWishlist(customerId: string) {
    const c = await this.db.query.customers.findFirst({ where: eq(schema.customers.id, customerId) });
    if (!c) throw new NotFoundException('Account not found');
    return { productIds: c.wishlistProductIds };
  }

  async setWishlist(customerId: string, productIds: number[]) {
    const unique = [...new Set(productIds)];
    // keep only products that exist and are active
    const valid = unique.length
      ? await this.db
          .select({ id: schema.products.id })
          .from(schema.products)
          .where(and(inArray(schema.products.id, unique), eq(schema.products.isActive, true)))
      : [];
    const validSet = new Set(valid.map((v) => v.id));
    const clean = unique.filter((id) => validSet.has(id));

    const [row] = await this.db
      .update(schema.customers)
      .set({ wishlistProductIds: clean, updatedAt: new Date() })
      .where(eq(schema.customers.id, customerId))
      .returning({ ids: schema.customers.wishlistProductIds });
    if (!row) throw new NotFoundException('Account not found');
    return { productIds: row.ids };
  }

  /** Admin: customers with order count and total spend (rejected orders excluded). */
  async listAdmin(q: AdminCustomersQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 100;
    const like = q.search?.trim() ? `%${escapeLike(q.search.trim())}%` : null;
    const where = like
      ? or(ilike(schema.customers.name, like), ilike(schema.customers.email, like), ilike(schema.customers.phone, like))
      : undefined;

    const rows = await this.db
      .select({
        id: schema.customers.id,
        name: schema.customers.name,
        email: schema.customers.email,
        phone: schema.customers.phone,
        address: schema.customers.address,
        createdAt: schema.customers.createdAt,
        orderCount: sql<number>`count(${schema.orders.id}) filter (where ${schema.orders.orderDecision} <> 'Rejected')`.mapWith(Number),
        totalSpendUSD: sql<string>`coalesce(sum(${schema.orders.totalUSD}) filter (where ${schema.orders.orderDecision} <> 'Rejected'), 0)`.mapWith(Number),
      })
      .from(schema.customers)
      .leftJoin(
        schema.orders,
        or(eq(schema.orders.customerId, schema.customers.id), eq(schema.orders.customerEmail, schema.customers.email)),
      )
      .where(where)
      .groupBy(schema.customers.id)
      .orderBy(desc(schema.customers.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);

    const [{ total }] = await this.db.select({ total: count() }).from(schema.customers).where(where);
    return { items: rows, total };
  }
}
