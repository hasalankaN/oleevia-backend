CREATE TYPE "public"."admin_role" AS ENUM('Admin', 'Editor', 'Viewer');--> statement-breakpoint
CREATE TYPE "public"."admin_status" AS ENUM('active', 'inactive', 'pending');--> statement-breakpoint
CREATE TYPE "public"."currency_code" AS ENUM('USD', 'LKR');--> statement-breakpoint
CREATE TYPE "public"."order_decision" AS ENUM('Pending', 'Accepted', 'Rejected');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('Order Placed', 'Atelier Tailoring', 'Packaging & QC', 'Dispatched', 'Delivered');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('Cash on Delivery', 'Online Bank Transfer', 'Card');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('Pending Verification', 'Verified', 'Pay on Delivery', 'Paid', 'Rejected');--> statement-breakpoint
CREATE TYPE "public"."snow_intensity" AS ENUM('gentle', 'festive', 'blizzard');--> statement-breakpoint
CREATE SEQUENCE "public"."order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1001 CACHE 1;--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(150) NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"role" "admin_role" DEFAULT 'Viewer' NOT NULL,
	"privileges" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "admin_status" DEFAULT 'active' NOT NULL,
	"last_login" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "app_settings" (
	"id" varchar(20) PRIMARY KEY DEFAULT 'default' NOT NULL,
	"christmas_theme_enabled" boolean DEFAULT false NOT NULL,
	"snow_intensity" "snow_intensity" DEFAULT 'gentle' NOT NULL,
	"show_holiday_banner" boolean DEFAULT false NOT NULL,
	"holiday_banner_text" text DEFAULT '' NOT NULL,
	"enabled_payment_methods" jsonb DEFAULT '["Cash on Delivery","Online Bank Transfer","Card"]'::jsonb NOT NULL,
	"default_currency" "currency_code" DEFAULT 'USD' NOT NULL,
	"exchange_rate_lkr" integer DEFAULT 300 NOT NULL,
	"shipping_threshold_usd" numeric(10, 2) DEFAULT '150' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"bank_name" varchar(150) NOT NULL,
	"branch" varchar(150) NOT NULL,
	"account_name" varchar(150) NOT NULL,
	"account_number" varchar(60) NOT NULL,
	"notes" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"slug" varchar(160) NOT NULL,
	"tag" varchar(120) NOT NULL,
	"subtitle" varchar(255),
	"image" text NOT NULL,
	"featured" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "categories_name_unique" UNIQUE("name"),
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(150) NOT NULL,
	"email" varchar(255) NOT NULL,
	"phone" varchar(30),
	"address" text,
	"password_hash" varchar(255) NOT NULL,
	"wishlist_product_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "customers_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "newsletter_subscribers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "newsletter_subscribers_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"order_id" varchar(32) NOT NULL,
	"product_id" integer NOT NULL,
	"product_name" varchar(255) NOT NULL,
	"image1" text NOT NULL,
	"unit_price_usd" numeric(10, 2) NOT NULL,
	"unit_price_lkr" integer NOT NULL,
	"size" varchar(40) NOT NULL,
	"qty" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_timeline" (
	"id" uuid PRIMARY KEY NOT NULL,
	"order_id" varchar(32) NOT NULL,
	"status" "order_status" NOT NULL,
	"note" text NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"customer_id" uuid,
	"customer_name" varchar(150) NOT NULL,
	"customer_email" varchar(255) NOT NULL,
	"phone" varchar(30) NOT NULL,
	"shipping_address" text NOT NULL,
	"total_usd" numeric(12, 2) NOT NULL,
	"total_lkr" integer NOT NULL,
	"currency" "currency_code" DEFAULT 'USD' NOT NULL,
	"payment_method" "payment_method" NOT NULL,
	"payment_status" "payment_status" NOT NULL,
	"order_decision" "order_decision" DEFAULT 'Pending' NOT NULL,
	"bank_slip_image" text,
	"slip_inspected" boolean DEFAULT false NOT NULL,
	"status" "order_status" DEFAULT 'Order Placed' NOT NULL,
	"tracking_code" varchar(120) DEFAULT 'Pending Atelier Dispatch' NOT NULL,
	"estimated_delivery" varchar(120) DEFAULT 'In 3–5 business days' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"mobile_name" varchar(255),
	"category_id" uuid NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"price_lkr" integer NOT NULL,
	"fabric" varchar(255) DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"image1" text NOT NULL,
	"image2" text NOT NULL,
	"gallery_images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"description_images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sizes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"stock_by_size" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "story_highlights" (
	"id" uuid PRIMARY KEY NOT NULL,
	"label" varchar(120) NOT NULL,
	"title" varchar(255) NOT NULL,
	"caption" text DEFAULT '' NOT NULL,
	"image" text NOT NULL,
	"thumb" text NOT NULL,
	"target_category" varchar(120) DEFAULT 'All' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_timeline" ADD CONSTRAINT "order_timeline_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_timeline_order_idx" ON "order_timeline" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "orders_customer_id_idx" ON "orders" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "orders_customer_email_idx" ON "orders" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" USING btree ("category_id");