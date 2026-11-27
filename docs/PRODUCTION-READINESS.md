# British Furniture — Production Readiness Assessment

**Audit Date:** 2026-11-26  
**Final Release Decision:** **`READY AFTER LISTED BLOCKERS`**

---

## 1. Verified & Ready in Application Code

- **Full-Stack Storefront & Admin Redesign:** Customer storefront, official `british FURNITURES` brand identity (`BrandLogo` & `icon.svg`), interactive catalogue/cart/checkout/account/orders/estimator flows, and all 11 admin console modules pass automated functional, RBAC, responsive (`320`–`1440px`), broken-image, keyboard-navigation, and `prefers-reduced-motion` checks.
- **Database Integrity & Migrations:** Normalized PostgreSQL schema (`prisma/schema.prisma`, version-controlled migration) with GBP minor-unit integer pricing (`pence`), historical `OrderItem` snapshots, atomic stock reservation & release on cancellation/failure, and immutable `AuditLog`.
- **Security Controls Verified:** Argon2id password hashing, DB-backed revocable `HttpOnly` sessions, same-origin + `Sec-Fetch-Site` CSRF enforcement, role-permission checks (`CUSTOMER_SUPPORT`, `CONTENT_MANAGER`, `SUPER_ADMIN` verified), suspended-user rejection, magic-byte file upload validation (`400` on spoofed `.jpg`), Zod request/env validation, and `X-Robots-Tag: noindex` on `/admin` and `/api`.
- **Clean Automated Verification Suite:** `npx prisma validate`, `npm run typecheck`, `npm run lint` (`0` warnings), `npm test` (`14/14`), `npm run build` (`39` routes), `node tests/integration/verify-live.mjs`, independent API/8-viewport audit, and `npm run test:e2e` (`8/8`) all passed after final edits.

---

## 2. Production Blockers Requiring External Credentials / Client Sign-Off

The application code is verified ready; production cutover cannot proceed until the following external infrastructure dependencies are provisioned and configured:

1. **Managed PostgreSQL 16 Database:**
   - Local QA runs against single-process Prisma Postgres (`prisma dev`). Provision managed PostgreSQL (`DATABASE_URL` + `DIRECT_URL` with TLS and production connection pool size) and apply migrations cleanly (`npx prisma migrate deploy`).
2. **Stripe UK Live Merchant Account & Elements Integration:**
   - Currently `PAYMENT_PROVIDER="dev_sandbox"`. Configure `PAYMENT_PROVIDER="stripe"`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET`, and wire Stripe Elements payment confirmation on `/checkout` using the `clientSecret` already returned by `POST /api/v1/checkout`.
3. **Transactional Email Provider & Domain DNS:**
   - Currently `EMAIL_PROVIDER="dev_console"` (logs to console + `EmailOutbox`). Configure Resend (`EMAIL_PROVIDER="resend"` + `RESEND_API_KEY`) or verified SMTP with SPF/DKIM/DMARC records on `britishfurnitures.co.uk`.
4. **S3-Compatible Object Storage:**
   - Currently `STORAGE_PROVIDER="local"` (`public/uploads/`). Wire an S3/Cloudflare R2 upload client in `/api/v1/admin/upload` before multi-instance or containerised hosting.
5. **Redis Distributed Rate Limiting & Caching:**
   - Currently `src/lib/security.ts` uses an in-memory sliding window. Wire `REDIS_URL` before multi-replica horizontal scaling.
6. **Production Environment Secrets & Seed Hygiene:**
   - Set a cryptographically strong `AUTH_SECRET` (`env.ts` rejects the dev secret in production) and ensure `prisma/seed.ts` dev `@britishfurnitures.local` accounts are not seeded into production.
7. **Magento 2 Legacy Data Migration & Client Sign-Offs:**
   - Obtain read-only Magento API/DB/media export access (`docs/AUDIT_AND_MIGRATION.md`), reconcile SKU/category/URL mappings, and confirm final business policies (VAT display, free delivery threshold, 30-day vs 90-day returns, binding installation calculator rates).
