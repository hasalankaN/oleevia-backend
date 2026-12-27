import {
  Injectable, Inject, BadRequestException, NotFoundException, ConflictException,
} from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { and, asc, count, desc, eq, ilike, inArray, or, sql, SQL } from 'drizzle-orm';
import * as schema from '../database/schema';
import { ORDER_STATUSES } from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { AppManagementService } from '../app-management/app-management.service';
import { EmailService } from '../email/email.service';
import { FilesService } from '../files/files.service';
import { escapeLike } from '../common/slug.util';
import {
  AdminOrdersQueryDto, CreateOrderDto, ReviewOrderDto, UpdateOrderStatusDto,
} from './dto/order.dto';

type OrderFull = schema.Order & { items: schema.OrderItem[]; timeline: schema.OrderTimelineEntry[] };
type Tx = Parameters<Parameters<NodePgDatabase<typeof schema>['transaction']>[0]>[0];

const BANK = 'Online Bank Transfer';

@Injectable()
export class OrdersService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly settings: AppManagementService,
    private readonly email: EmailService,
    private readonly files: FilesService,
  ) {}

  /* ------------------------------------------------------------------ */
  /* mapping                                                            */
  /* ------------------------------------------------------------------ */
  toOrderDto(o: OrderFull, opts: { bankSlipImage?: string | null } = {}) {
    return {
      id: o.id,
      customerId: o.customerId,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
      phone: o.phone,
      shippingAddress: o.shippingAddress,
      items: o.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        image1: i.image1,
        unitPriceUSD: Number(i.unitPriceUSD),
        unitPriceLKR: i.unitPriceLKR,
        size: i.size,
        qty: i.qty,
      })),
      totalUSD: Number(o.totalUSD),
      totalLKR: o.totalLKR,
      currency: o.currency,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      orderDecision: o.orderDecision,
      bankSlipImage: 'bankSlipImage' in opts ? opts.bankSlipImage : o.bankSlipImage,
      slipInspected: o.slipInspected,
      status: o.status,
      trackingCode: o.trackingCode,
      estimatedDelivery: o.estimatedDelivery,
      timeline: [...o.timeline]
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
        .map((t) => ({ status: t.status, note: t.note, timestamp: t.timestamp })),
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    };
  }

  /** Admin/own view: bank slip links are re-signed so they never expire for the reviewer. */
  private async toAdminDto(o: OrderFull) {
    return this.toOrderDto(o, { bankSlipImage: await this.files.refreshUrl(o.bankSlipImage) });
  }

  private async load(id: string, runner: Pick<NodePgDatabase<typeof schema>, 'query'> = this.db): Promise<OrderFull | undefined> {
    return (await runner.query.orders.findFirst({
      where: eq(schema.orders.id, id),
      with: { items: true, timeline: true },
    })) as OrderFull | undefined;
  }

  private maskEmail(email: string) {
    const [u, d] = email.split('@');
    return `${u.slice(0, 1)}${'*'.repeat(Math.max(2, u.length - 1))}@${d}`;
  }

  private maskPhone(phone: string) {
    const digits = phone.replace(/\D/g, '');
    return digits.length > 3 ? `${'*'.repeat(Math.max(4, digits.length - 3))}${digits.slice(-3)}` : '***';
  }

  private maskAddress(address: string) {
    const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
    return parts.length > 1 ? `…, ${parts[parts.length - 1]}` : '********';
  }

  /* ------------------------------------------------------------------ */
  /* create                                                             */
  /* ------------------------------------------------------------------ */
  async create(dto: CreateOrderDto, customerId?: string) {
    const settings = await this.settings.getSettings();

    if (!settings.enabledPaymentMethods.includes(dto.paymentMethod)) {
      throw new BadRequestException(`Payment method "${dto.paymentMethod}" is currently unavailable`);
    }

    let bankSlipImage: string | null = null;
    if (dto.paymentMethod === BANK) {
      if (!dto.bankSlipImage) throw new BadRequestException('bankSlipImage is required for Online Bank Transfer');
      if (!this.files.isOwnedUrl(dto.bankSlipImage)) {
        throw new BadRequestException('bankSlipImage must be an uploaded slip (use POST /orders/upload-slip)');
      }
      bankSlipImage = dto.bankSlipImage;
    }

    // merge duplicate lines (same product + size)
    const merged = new Map<string, { productId: number; size: string; qty: number }>();
    for (const it of dto.items) {
      const key = `${it.productId}:${it.size.trim()}`;
      const prev = merged.get(key);
      if (prev) prev.qty += it.qty;
      else merged.set(key, { productId: it.productId, size: it.size.trim(), qty: it.qty });
    }
    const lines = [...merged.values()];

    const orderId = await this.db.transaction(async (tx) => {
      const ids = [...new Set(lines.map((l) => l.productId))].sort((a, b) => a - b);
      // lock rows in id order (prevents overselling + deadlocks)
      const rows = await tx.select().from(schema.products).where(inArray(schema.products.id, ids)).orderBy(asc(schema.products.id)).for('update');
      const byId = new Map(rows.map((p) => [p.id, p]));

      let totalCents = 0;
      let totalLKR = 0;
      const stockUpdates = new Map<number, Record<string, number>>();
      const itemRows: (typeof schema.orderItems.$inferInsert)[] = [];

      for (const line of lines) {
        const p = byId.get(line.productId);
        if (!p || !p.isActive) throw new NotFoundException(`Product ${line.productId} not found`);
        if (!p.sizes.includes(line.size)) throw new BadRequestException(`Size "${line.size}" is not available for "${p.name}"`);

        const stock = stockUpdates.get(p.id) ?? { ...p.stockBySize };
        const available = stock[line.size] ?? 0;
        if (available < line.qty) {
          throw new ConflictException(`Insufficient stock for "${p.name}" (${line.size}): ${available} left, ${line.qty} requested`);
        }
        stock[line.size] = available - line.qty;
        stockUpdates.set(p.id, stock);

        totalCents += Math.round(Number(p.price) * 100) * line.qty;
        totalLKR += p.priceLKR * line.qty;
        itemRows.push({
          orderId: '', // set below
          productId: p.id,
          productName: p.name,
          image1: p.image1,
          unitPriceUSD: Number(p.price).toFixed(2),
          unitPriceLKR: p.priceLKR,
          size: line.size,
          qty: line.qty,
        });
      }

      for (const [pid, stock] of stockUpdates) {
        await tx.update(schema.products).set({ stockBySize: stock, updatedAt: new Date() }).where(eq(schema.products.id, pid));
      }

      const seq = await tx.execute(sql`select nextval('order_number_seq') as n`);
      const id = `OLV-${new Date().getFullYear()}-${(seq.rows[0] as any).n}`;

      const isBank = dto.paymentMethod === BANK;
      await tx.insert(schema.orders).values({
        id,
        customerId: customerId ?? null,
        customerName: dto.customerName.trim(),
        customerEmail: dto.customerEmail.trim().toLowerCase(),
        phone: dto.phone.trim(),
        shippingAddress: dto.shippingAddress.trim(),
        totalUSD: (totalCents / 100).toFixed(2),
        totalLKR,
        currency: dto.currency ?? settings.defaultCurrency,
        paymentMethod: dto.paymentMethod,
        paymentStatus: isBank ? 'Pending Verification' : dto.paymentMethod === 'Card' ? 'Paid' : 'Pay on Delivery',
        // only bank transfers need manual review; COD/Card are accepted on placement
        orderDecision: isBank ? 'Pending' : 'Accepted',
        bankSlipImage,
        status: 'Order Placed',
      });
      await tx.insert(schema.orderItems).values(itemRows.map((r) => ({ ...r, orderId: id })));
      await tx.insert(schema.orderTimeline).values({
        orderId: id,
        status: 'Order Placed',
        note: isBank ? 'Order placed. Awaiting bank slip verification.' : 'Order placed.',
      });
      return id;
    });

    const order = (await this.load(orderId))!;
    const totalLabel = order.currency === 'LKR' ? `LKR ${order.totalLKR.toLocaleString('en-US')}` : `USD ${Number(order.totalUSD).toFixed(2)}`;
    void this.email.sendOrderConfirmationEmail(order.customerEmail, order.customerName, {
      id: order.id,
      totalLabel,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      items: order.items,
    });
    return { order: this.toOrderDto(order) };
  }

  /* ------------------------------------------------------------------ */
  /* customer / public reads                                            */
  /* ------------------------------------------------------------------ */
  async track(orderId: string) {
    const order = await this.load(orderId);
    if (!order) throw new NotFoundException('Order not found');
    const dto = this.toOrderDto(order, { bankSlipImage: null });
    return {
      order: {
        ...dto,
        customerId: null,
        customerEmail: this.maskEmail(order.customerEmail),
        phone: this.maskPhone(order.phone),
        shippingAddress: this.maskAddress(order.shippingAddress),
      },
    };
  }

  async listForCustomer(customerId: string, email: string) {
    const rows = (await this.db.query.orders.findMany({
      where: or(eq(schema.orders.customerId, customerId), eq(schema.orders.customerEmail, email.toLowerCase())),
      with: { items: true, timeline: true },
      orderBy: desc(schema.orders.createdAt),
    })) as OrderFull[];
    return { items: rows.map((o) => this.toOrderDto(o)) };
  }

  /* ------------------------------------------------------------------ */
  /* admin                                                              */
  /* ------------------------------------------------------------------ */
  async listAdmin(q: AdminOrdersQueryDto) {
    const conds: (SQL | undefined)[] = [];
    if (q.status) conds.push(eq(schema.orders.status, q.status));
    if (q.decision) conds.push(eq(schema.orders.orderDecision, q.decision));
    if (q.paymentMethod) conds.push(eq(schema.orders.paymentMethod, q.paymentMethod));
    if (q.search?.trim()) {
      const like = `%${escapeLike(q.search.trim())}%`;
      conds.push(or(ilike(schema.orders.id, like), ilike(schema.orders.customerName, like), ilike(schema.orders.customerEmail, like)));
    }
    const where = and(...conds);
    const page = q.page ?? 1;
    const limit = q.limit ?? 100;

    const [rows, [{ total }]] = await Promise.all([
      this.db.query.orders.findMany({
        where,
        with: { items: true, timeline: true },
        orderBy: desc(schema.orders.createdAt),
        limit,
        offset: (page - 1) * limit,
      }) as Promise<OrderFull[]>,
      this.db.select({ total: count() }).from(schema.orders).where(where),
    ]);
    return { items: await Promise.all(rows.map((o) => this.toAdminDto(o))), total };
  }

  /** Accept / reject a bank-transfer order after inspecting its slip. */
  async review(id: string, dto: ReviewOrderDto) {
    await this.db.transaction(async (tx) => {
      const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, id)).for('update');
      if (!order) throw new NotFoundException('Order not found');
      if (order.paymentMethod !== BANK) throw new BadRequestException('Only bank transfer orders require slip review');
      if (order.orderDecision !== 'Pending') throw new ConflictException(`Order was already ${order.orderDecision.toLowerCase()}`);

      if (dto.decision === 'Accepted') {
        if (!order.bankSlipImage) throw new BadRequestException('Order has no bank slip to verify');
        if (!dto.slipInspected) throw new BadRequestException('slipInspected must be true before accepting');

        await tx
          .update(schema.orders)
          .set({ orderDecision: 'Accepted', paymentStatus: 'Verified', status: 'Atelier Tailoring', slipInspected: true, updatedAt: new Date() })
          .where(eq(schema.orders.id, id));
        await tx.insert(schema.orderTimeline).values({
          orderId: id,
          status: 'Atelier Tailoring',
          note: dto.note?.trim() || 'Payment verified. Your order has moved to Atelier Tailoring.',
        });
      } else {
        await this.restoreStock(tx, id);
        await tx
          .update(schema.orders)
          .set({ orderDecision: 'Rejected', paymentStatus: 'Rejected', slipInspected: dto.slipInspected, updatedAt: new Date() })
          .where(eq(schema.orders.id, id));
        await tx.insert(schema.orderTimeline).values({
          orderId: id,
          status: order.status,
          note: dto.note?.trim() || 'Payment could not be verified. Order rejected.',
        });
      }
    });

    const order = (await this.load(id))!;
    void this.email.sendOrderReviewEmail(order.customerEmail, order.customerName, order.id, dto.decision, dto.note);
    return { order: await this.toAdminDto(order) };
  }

  private async restoreStock(tx: Tx, orderId: string) {
    const items = await tx.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, orderId));
    const ids = [...new Set(items.map((i) => i.productId))].sort((a, b) => a - b);
    if (!ids.length) return;
    const products = await tx.select().from(schema.products).where(inArray(schema.products.id, ids)).orderBy(asc(schema.products.id)).for('update');

    for (const p of products) {
      const stock = { ...p.stockBySize };
      const sizes = [...p.sizes];
      for (const it of items.filter((i) => i.productId === p.id)) {
        stock[it.size] = (stock[it.size] ?? 0) + it.qty;
        if (!sizes.includes(it.size)) sizes.push(it.size);
      }
      await tx.update(schema.products).set({ stockBySize: stock, sizes, updatedAt: new Date() }).where(eq(schema.products.id, p.id));
    }
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    await this.db.transaction(async (tx) => {
      const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, id)).for('update');
      if (!order) throw new NotFoundException('Order not found');

      if (order.orderDecision === 'Rejected') throw new ConflictException('Rejected orders cannot be updated');

      const from = ORDER_STATUSES.indexOf(order.status);
      const to = ORDER_STATUSES.indexOf(dto.status);
      if (to < from) throw new BadRequestException(`Cannot move an order back from "${order.status}" to "${dto.status}"`);
      if (order.paymentMethod === BANK && order.orderDecision !== 'Accepted' && to > 0) {
        throw new ConflictException('Bank transfer orders cannot advance past "Order Placed" until the payment is accepted');
      }

      const set: Partial<schema.Order> = { status: dto.status, updatedAt: new Date() };
      if (dto.trackingCode !== undefined) set.trackingCode = dto.trackingCode.trim() || order.trackingCode;
      if (dto.estimatedDelivery !== undefined) set.estimatedDelivery = dto.estimatedDelivery.trim() || order.estimatedDelivery;

      await tx.update(schema.orders).set(set).where(eq(schema.orders.id, id));
      await tx.insert(schema.orderTimeline).values({
        orderId: id,
        status: dto.status,
        note: dto.note?.trim() || `Status updated to ${dto.status}.`,
      });
    });

    const order = (await this.load(id))!;
    void this.email.sendOrderStatusEmail(
      order.customerEmail, order.customerName, order.id, order.status, order.trackingCode, order.estimatedDelivery, dto.note,
    );
    return { order: await this.toAdminDto(order) };
  }
}
