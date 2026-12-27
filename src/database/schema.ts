import {
  pgTable,
  pgEnum,
  pgSequence,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  serial,
  numeric,
  timestamp,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';
import { InferSelectModel, relations } from 'drizzle-orm';
import crypto from 'crypto';

/* ------------------------------------------------------------------ */
/* Enums (single source of truth for DB + DTO validation)             */
/* ------------------------------------------------------------------ */
export const ORDER_STATUSES = [
  'Order Placed',
  'Atelier Tailoring',
  'Packaging & QC',
  'Dispatched',
  'Delivered',
] as const;
export const PAYMENT_METHODS = ['Cash on Delivery', 'Online Bank Transfer', 'Card'] as const;
export const PAYMENT_STATUSES = [
  'Pending Verification',
  'Verified',
  'Pay on Delivery',
  'Paid',
  'Rejected',
] as const;
export const ORDER_DECISIONS = ['Pending', 'Accepted', 'Rejected'] as const;
export const SNOW_INTENSITIES = ['gentle', 'festive', 'blizzard'] as const;
export const CURRENCY_CODES = ['USD', 'LKR'] as const;
export const ADMIN_ROLES = ['Admin', 'Editor', 'Viewer'] as const;
export const ADMIN_STATUSES = ['active', 'inactive', 'pending'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type OrderDecision = (typeof ORDER_DECISIONS)[number];
export type SnowIntensity = (typeof SNOW_INTENSITIES)[number];
export type CurrencyCode = (typeof CURRENCY_CODES)[number];
export type AdminRole = (typeof ADMIN_ROLES)[number];
export type AdminStatus = (typeof ADMIN_STATUSES)[number];

export const orderStatusEnum = pgEnum('order_status', ORDER_STATUSES);
export const paymentMethodEnum = pgEnum('payment_method', PAYMENT_METHODS);
export const paymentStatusEnum = pgEnum('payment_status', PAYMENT_STATUSES);
export const orderDecisionEnum = pgEnum('order_decision', ORDER_DECISIONS);
export const snowIntensityEnum = pgEnum('snow_intensity', SNOW_INTENSITIES);
export const currencyCodeEnum = pgEnum('currency_code', CURRENCY_CODES);
export const adminRoleEnum = pgEnum('admin_role', ADMIN_ROLES);
export const adminStatusEnum = pgEnum('admin_status', ADMIN_STATUSES);

/** Sequence used to build human readable order ids: OLV-YYYY-XXXX */
export const orderNumberSeq = pgSequence('order_number_seq', { startWith: 1001 });

const uuidPk = (name: string) =>
  uuid(name)
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

/* ------------------------------------------------------------------ */
/* Catalog                                                            */
/* ------------------------------------------------------------------ */
export const categories = pgTable('categories', {
  id: uuidPk('id'),
  name: varchar('name', { length: 120 }).notNull().unique(),
  slug: varchar('slug', { length: 160 }).notNull().unique(),
  tag: varchar('tag', { length: 120 }).notNull(),
  subtitle: varchar('subtitle', { length: 255 }),
  image: text('image').notNull(),
  featured: boolean('featured').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    mobileName: varchar('mobile_name', { length: 255 }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    priceLKR: integer('price_lkr').notNull(),
    fabric: varchar('fabric', { length: 255 }).notNull().default(''),
    description: text('description').notNull().default(''),
    image1: text('image1').notNull(),
    image2: text('image2').notNull(),
    galleryImages: jsonb('gallery_images').$type<string[]>().notNull().default([]),
    descriptionImages: jsonb('description_images').$type<string[]>().notNull().default([]),
    sizes: jsonb('sizes').$type<string[]>().notNull().default([]),
    stockBySize: jsonb('stock_by_size').$type<Record<string, number>>().notNull().default({}),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [index('products_category_idx').on(t.categoryId)],
);

export const storyHighlights = pgTable('story_highlights', {
  id: uuidPk('id'),
  label: varchar('label', { length: 120 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  caption: text('caption').notNull().default(''),
  image: text('image').notNull(),
  thumb: text('thumb').notNull(),
  /** "All" or a category name */
  targetCategory: varchar('target_category', { length: 120 }).notNull().default('All'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Accounts                                                           */
/* ------------------------------------------------------------------ */
export const customers = pgTable('customers', {
  id: uuidPk('id'),
  name: varchar('name', { length: 150 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  phone: varchar('phone', { length: 30 }),
  address: text('address'),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  wishlistProductIds: jsonb('wishlist_product_ids').$type<number[]>().notNull().default([]),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const adminUsers = pgTable('admin_users', {
  id: uuidPk('id'),
  name: varchar('name', { length: 150 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: adminRoleEnum('role').notNull().default('Viewer'),
  privileges: jsonb('privileges').$type<string[]>().notNull().default([]),
  status: adminStatusEnum('status').notNull().default('active'),
  lastLogin: timestamp('last_login'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Orders                                                             */
/* ------------------------------------------------------------------ */
export const orders = pgTable(
  'orders',
  {
    /** e.g. OLV-2026-1042 */
    id: varchar('id', { length: 32 }).primaryKey(),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    customerName: varchar('customer_name', { length: 150 }).notNull(),
    customerEmail: varchar('customer_email', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 30 }).notNull(),
    shippingAddress: text('shipping_address').notNull(),
    totalUSD: numeric('total_usd', { precision: 12, scale: 2 }).notNull(),
    totalLKR: integer('total_lkr').notNull(),
    currency: currencyCodeEnum('currency').notNull().default('USD'),
    paymentMethod: paymentMethodEnum('payment_method').notNull(),
    paymentStatus: paymentStatusEnum('payment_status').notNull(),
    orderDecision: orderDecisionEnum('order_decision').notNull().default('Pending'),
    bankSlipImage: text('bank_slip_image'),
    slipInspected: boolean('slip_inspected').notNull().default(false),
    status: orderStatusEnum('status').notNull().default('Order Placed'),
    trackingCode: varchar('tracking_code', { length: 120 }).notNull().default('Pending Atelier Dispatch'),
    estimatedDelivery: varchar('estimated_delivery', { length: 120 })
      .notNull()
      .default('In 3–5 business days'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('orders_customer_id_idx').on(t.customerId),
    index('orders_customer_email_idx').on(t.customerEmail),
    index('orders_created_at_idx').on(t.createdAt),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuidPk('id'),
    orderId: varchar('order_id', { length: 32 })
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    /** snapshots at purchase time */
    productName: varchar('product_name', { length: 255 }).notNull(),
    image1: text('image1').notNull(),
    unitPriceUSD: numeric('unit_price_usd', { precision: 10, scale: 2 }).notNull(),
    unitPriceLKR: integer('unit_price_lkr').notNull(),
    size: varchar('size', { length: 40 }).notNull(),
    qty: integer('qty').notNull(),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)],
);

export const orderTimeline = pgTable(
  'order_timeline',
  {
    id: uuidPk('id'),
    orderId: varchar('order_id', { length: 32 })
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    status: orderStatusEnum('status').notNull(),
    note: text('note').notNull(),
    timestamp: timestamp('timestamp').notNull().defaultNow(),
  },
  (t) => [index('order_timeline_order_idx').on(t.orderId)],
);

/* ------------------------------------------------------------------ */
/* App management                                                     */
/* ------------------------------------------------------------------ */
export interface HeroSlide {
  id: string;
  image: string;
  alt: string;
  link?: string;
  active: boolean;
  order: number;
}

export const appSettings = pgTable('app_settings', {
  /** singleton row: "default" */
  id: varchar('id', { length: 20 }).primaryKey().default('default'),
  christmasThemeEnabled: boolean('christmas_theme_enabled').notNull().default(false),
  snowIntensity: snowIntensityEnum('snow_intensity').notNull().default('gentle'),
  showHolidayBanner: boolean('show_holiday_banner').notNull().default(false),
  holidayBannerText: text('holiday_banner_text').notNull().default(''),
  enabledPaymentMethods: jsonb('enabled_payment_methods')
    .$type<PaymentMethod[]>()
    .notNull()
    .default(['Cash on Delivery', 'Online Bank Transfer', 'Card']),
  heroSlides: jsonb('hero_slides').$type<HeroSlide[]>().notNull().default([]),
  defaultCurrency: currencyCodeEnum('default_currency').notNull().default('LKR'),
  exchangeRateLKR: integer('exchange_rate_lkr').notNull().default(300),
  shippingThresholdUSD: numeric('shipping_threshold_usd', { precision: 10, scale: 2 })
    .notNull()
    .default('150'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const bankAccounts = pgTable('bank_accounts', {
  id: uuidPk('id'),
  bankName: varchar('bank_name', { length: 150 }).notNull(),
  branch: varchar('branch', { length: 150 }).notNull(),
  accountName: varchar('account_name', { length: 150 }).notNull(),
  accountNumber: varchar('account_number', { length: 60 }).notNull(),
  notes: text('notes'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: uuidPk('id'),
  email: varchar('email', { length: 255 }).notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Relations (for db.query.* with: { ... })                           */
/* ------------------------------------------------------------------ */
export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
}));

export const ordersRelations = relations(orders, ({ many, one }) => ({
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  items: many(orderItems),
  timeline: many(orderTimeline),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const orderTimelineRelations = relations(orderTimeline, ({ one }) => ({
  order: one(orders, { fields: [orderTimeline.orderId], references: [orders.id] }),
}));

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */
export type Category = InferSelectModel<typeof categories>;
export type Product = InferSelectModel<typeof products>;
export type StoryHighlight = InferSelectModel<typeof storyHighlights>;
export type Customer = InferSelectModel<typeof customers>;
export type AdminUser = InferSelectModel<typeof adminUsers>;
export type Order = InferSelectModel<typeof orders>;
export type OrderItem = InferSelectModel<typeof orderItems>;
export type OrderTimelineEntry = InferSelectModel<typeof orderTimeline>;
export type AppSettings = InferSelectModel<typeof appSettings>;
export type BankAccount = InferSelectModel<typeof bankAccounts>;
export type NewsletterSubscriber = InferSelectModel<typeof newsletterSubscribers>;
