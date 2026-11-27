# British Furniture — Full-Stack Next.js E-Commerce & Admin Platform

A production-oriented redesign and full-stack rebuild of [britishfurnitures.co.uk](https://britishfurnitures.co.uk/) built with **Next.js App Router, React, TypeScript, Tailwind CSS, PostgreSQL, and Prisma ORM**.

---

## Architecture Overview

- **Single Coherent Full-Stack Application:**
  - **Storefront (`src/app/(storefront)/*`):** Server-rendered and dynamic pages for editorial homepage, departments/categories, catalogue filtering/sorting/pagination, full-text search, product detail pages (gallery, zoom, variants, specs, structured data), wishlist, basket, checkout, customer account portal, order tracking, installation estimator, bespoke enquiries, and CMS pages.
  - **Admin Panel (`src/app/admin/*`):** Dedicated role-protected operations portal (`/admin`) managing products, categories, SKU inventory + movements, orders + shipments + refunds, customers, promotions, CMS banners/pages/reviews, enquiries/newsletter, staff roles/audit logs, and store settings.
  - **Versioned REST API (`src/app/api/v1/*`):** Zod-validated Next.js Route Handlers backed by server-only business services (`src/server/services/*`). OpenAPI 3.1 spec available at `/api/v1/docs`.
  - **Database (`prisma/schema.prisma`):** Normalized PostgreSQL schema with integer GBP minor units (`pence`), historical order item snapshots, atomic conditional stock reservation (`quantityOnHand - quantityReserved >= qty`), idempotent webhook reconciliation (`PaymentEvent.providerEventId`), and immutable `AuditLog`.
  - **Security:** Argon2id password hashing, DB-backed opaque session cookies (`HttpOnly`, `SameSite=Lax`), CSRF same-origin enforcement on state-changing requests, sliding-window rate limiting, magic-byte image upload validation, and server-side RBAC permissions across 7 roles (`CUSTOMER`, `SUPER_ADMIN`, `ADMIN`, `CATALOGUE_MANAGER`, `ORDER_MANAGER`, `CUSTOMER_SUPPORT`, `CONTENT_MANAGER`).

---

## Windows PowerShell Setup Instructions

### 1. Prerequisites
- **Node.js** 20+ (verified on v24.20.0)
- **Docker Desktop** (for local PostgreSQL 16 & Redis 7) or a local PostgreSQL 16 instance

### 2. Install Dependencies & Configure Environment
```powershell
cd "C:\Users\imdee\.gemini\antigravity\scratch\british-furniture"
Copy-Item .env.example .env
npm install
```
Edit `.env` if needed (default `DATABASE_URL` matches `docker-compose.yml`). Generate a strong `AUTH_SECRET` for staging/production:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### 3. Start PostgreSQL & Redis with Docker
```powershell
docker compose up -d
```

### 4. Generate Prisma Client, Apply Migrations & Seed Development Data
```powershell
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

### 5. Start Development Server
```powershell
npm run dev
```
Open `http://localhost:3000` for the storefront and `http://localhost:3000/admin` for the admin dashboard.

### 6. Run Quality Checks & Tests
```powershell
npm run typecheck
npm run lint
npm test
npm run build
```
For Playwright end-to-end tests (requires running app + seeded PostgreSQL):
```powershell
npx playwright install chromium
npm run test:e2e
```

---

## Development Seed Accounts (DO NOT USE IN PRODUCTION)

Created by `prisma/seed.ts` strictly for local development and QA:
- **Super Admin:** `superadmin@britishfurnitures.local` / `AdminDev!2026`
- **Catalogue Manager:** `catalogue@britishfurnitures.local` / `CatalogueDev!2026`
- **Customer Support:** `support@britishfurnitures.local` / `SupportDev!2026`
- **Content Manager:** `content@britishfurnitures.local` / `ContentDev!2026`
- **Demo Customer:** `customer@britishfurnitures.local` / `CustomerDev!2026`
- **Development Coupons:** `WELCOME10` (10% off orders over £150), `OFFICE50` (£50 off orders over £500)

---

## Database Backups & Recovery

### Creating a Compressed PostgreSQL Backup (Windows PowerShell)
```powershell
docker exec british-furniture-db pg_dump -U postgres -Fc british_furniture > "backup-$(Get-Date -Format 'yyyyMMdd-HHmmss').dump"
```

### Restoring from Backup
```powershell
Get-Content "backup-YYYYMMDD-HHMMSS.dump" -Encoding Byte -ReadCount 0 | docker exec -i british-furniture-db pg_restore -U postgres -d british_furniture --clean --if-exists
```

---

## Production Deployment & Pending External Integrations

### Configured vs Pending Integrations
1. **Payments (`PAYMENT_PROVIDER`):** Defaults to explicitly labelled `dev_sandbox` test adapter (never claims real charges). Set `PAYMENT_PROVIDER="stripe"`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET` for live UK GBP card processing via `/api/v1/payments/webhook`.
2. **Email (`EMAIL_PROVIDER`):** Defaults to `dev_console` + persistent `EmailOutbox` table. Configure `EMAIL_PROVIDER="resend"` and `RESEND_API_KEY` (or SMTP) for production mail delivery.
3. **Object Storage (`STORAGE_PROVIDER`):** Defaults to local `public/uploads/` with magic-byte validation (`jpg/png/webp`, <=5MB). Configure S3/R2 bucket credentials in `.env` for multi-instance production hosting.
4. **Redis (`REDIS_URL`):** Optional in single-node dev (uses in-memory sliding-window rate limiter). Recommended for distributed production rate limiting and caching.
5. **Client Business Rules Pending Approval:** See [docs/AUDIT_AND_MIGRATION.md](docs/AUDIT_AND_MIGRATION.md) for Magento cutover plan and policy confirmations (free delivery £ threshold, 30 vs 90-day returns, VAT display, installation quote rates).

### Security Checklist
- [x] Argon2id password hashing + DB-backed session revocation
- [x] Server-side RBAC permissions on every `/api/v1/admin/*` route
- [x] Server-calculated GBP prices, VAT, discounts, and delivery fees
- [x] Atomic conditional stock reservation preventing overselling
- [x] Idempotent checkout & webhook event processing
- [x] Same-origin CSRF verification & security response headers
- [x] `robots.ts` & `X-Robots-Tag: noindex` blocking `/admin` and `/api`
