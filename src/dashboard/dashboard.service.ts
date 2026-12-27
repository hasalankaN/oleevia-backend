import { Injectable, Inject } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { count, desc, eq, ne, and, sql } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { OrdersService } from '../orders/orders.service';
import { getStockStatus, getTotalStock } from '../stock/stock.util';

@Injectable()
export class DashboardService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly orders: OrdersService,
  ) {}

  async getDashboard() {
    const notRejected = ne(schema.orders.orderDecision, 'Rejected');

    const [[orderAgg], [{ active }], [{ pendingVerification }], [{ categoriesCount }], activeProducts, recent] = await Promise.all([
      this.db
        .select({
          totalOrders: count(),
          // revenue = accepted orders only (pending bank slips / rejected orders are not revenue)
          revenue: sql<string>`coalesce(sum(${schema.orders.totalUSD}) filter (where ${schema.orders.orderDecision} = 'Accepted'), 0)`,
        })
        .from(schema.orders),
      this.db.select({ active: count() }).from(schema.orders).where(and(notRejected, ne(schema.orders.status, 'Delivered'))),
      this.db.select({ pendingVerification: count() }).from(schema.orders).where(eq(schema.orders.paymentStatus, 'Pending Verification')),
      this.db.select({ categoriesCount: count() }).from(schema.categories),
      this.db.select({ stock: schema.products.stockBySize }).from(schema.products).where(eq(schema.products.isActive, true)),
      this.db.query.orders.findMany({ with: { items: true, timeline: true }, orderBy: desc(schema.orders.createdAt), limit: 10 }),
    ]);

    let totalStockUnits = 0;
    let lowOrOut = 0;
    for (const p of activeProducts) {
      const total = getTotalStock(p.stock);
      totalStockUnits += total;
      if (getStockStatus(total) !== 'in_stock') lowOrOut++;
    }

    return {
      kpis: {
        totalRevenueUSD: Number(orderAgg.revenue),
        totalOrders: orderAgg.totalOrders,
        activeOrders: active,
        pendingVerificationOrders: pendingVerification,
        categoriesCount,
        productsCount: activeProducts.length,
        totalStockUnits,
        lowOrOutOfStockCount: lowOrOut,
      },
      recentOrders: recent.map((o) => this.orders.toOrderDto(o as any, { bankSlipImage: undefined as any })),
    };
  }
}
