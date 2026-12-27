# Oleeviya Clothing Backend API

NestJS + PostgreSQL (Drizzle ORM) backend for the Oleeviya storefront and admin portal.
Built with the same architecture as `court-booking-backend`: module-per-feature
(`*.module / *.controller / *.service / dto/`), `AdminGuard` + `PrivilegeGuard` + `@RequirePrivileges`,
the Brevo `EmailService` and the Google Cloud Storage `FilesService`.

All endpoints are under the `/api` prefix. Swagger UI: `/docs`.

## Quick start

```bash
cp .env.example .env        # fill DATABASE_URL, JWT secrets, ...
yarn install
yarn db:migrate             # applies ./drizzle/*.sql   (or: yarn db:push)
yarn db:seed                # first admin (ADMIN_SEED_*) + app_settings row
yarn dev                    # http://localhost:3000/api
```

Production: `yarn build && yarn start` (entry: `dist/src/main.js`).

Changed the schema? `yarn db:generate` then `yarn db:migrate`.

## Structure

```
src/
  admin/            admin auth (login/refresh/logout/me), AdminGuard, PrivilegeGuard, privileges.ts
  auth/             customer auth (register/login/logout/me), JwtAuthGuard, OptionalJwtAuthGuard
  categories/       public list + admin CRUD (slug, rename cascade, reassign on delete)
  products/         public list/detail/related + admin CRUD (image rules, soft delete)
  stock/            admin stock list/summary + set/add per-size stock
  stories/          public list + admin CRUD
  orders/           checkout, slip upload, tracking, admin review + status pipeline
  customer/         wishlist, my orders, admin customers list
  app-management/   settings (theme, payments, currency) + bank accounts
  newsletter/       subscribe + admin list/CSV
  dashboard/        admin KPIs
  storefront/       GET /storefront/bootstrap
  email/            Brevo EmailService (from the reference project)
  files/            GCS FilesService (from the reference project)
  database/         schema.ts, database.module.ts, seed.ts
  common/           exception filter, auth/cookie + slug utils
```

## Auth & RBAC

* Customer: `Authorization: Bearer <token>` **or** HTTP-only cookie `CUSTOMER_COOKIE_NAME`.
* Admin: `idToken` (1h) as Bearer **or** cookie `ADMIN_COOKIE_NAME`; `refreshToken` (7d, 30d with `rememberMe`).
* Roles: `Admin` = everything · `Editor` = routes whose privilege is in `privileges` ·
  `Viewer` = same, **read-only** (GET).
* Privileges: `dashboard, categories, products, stock, orders, stories, app_management, customers, newsletter`.
* Admin/customer tokens carry a `type` claim, so one can never be used as the other.

## Errors

`{ "error": "message", "code": "BAD_REQUEST", "details"?: [...] }` (validation errors list messages in `details`).

## Behaviour notes / decisions

* **Orders**: totals are computed server-side; stock is checked and decremented inside one transaction
  with `SELECT ... FOR UPDATE` (no overselling under concurrency); rejecting a bank transfer restores stock once.
* Bank transfer → `Pending Verification` / `Pending`. **COD and Card orders are created as `Accepted`**
  (nothing to review) with payment status `Pay on Delivery` / `Paid`. There is **no card gateway** integrated yet:
  `Card` is marked `Paid` immediately as the spec says.
* Status can only move forward (or stay) and is blocked for rejected orders.
* Public tracking masks email, phone and address and never returns the slip.
* Dashboard revenue counts **Accepted** orders only; "active orders" excludes `Delivered` and rejected.
* Deleting a product that has orders archives it (`isActive=false`); otherwise it is removed.
* Uploads: magic-byte + size (5MB) validation. Set `GCS_PUBLIC_BASE_URL` (public bucket/CDN) so product/category
  image URLs never expire; otherwise signed URLs (7 days) are used. Bank slips stay private and are re-signed
  when an admin opens an order.
* Rate limits: default 120/min per IP; stricter on login/register, orders, slip upload, tracking, newsletter.
