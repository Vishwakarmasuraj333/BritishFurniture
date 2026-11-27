# British Furniture — Final Independent QA & Regression Report

**Audit Date:** 2026-11-26  
**Workspace:** `C:\Users\imdee\.gemini\antigravity\scratch\british-furniture`

## 1. Automated Verification Results (Run Against Final Build)

| Check | Command | Observed Output & Result |
|---|---|---|
| **Prisma Schema Validation** | `npx prisma validate` | **Passed** (`The schema at prisma\schema.prisma is valid`) |
| **TypeScript Typecheck** | `npm run typecheck` (`tsc --noEmit --noUnusedLocals --noUnusedParameters`) | **Passed** (exit code `0`) |
| **ESLint** | `npm run lint` (`eslint . --max-warnings=0`) | **Passed** (exit code `0`, `0` errors, `0` warnings) |
| **Unit Tests** | `npm test` (`vitest run`) | **Passed** — `4` files, `18 passed (18)` (`validation.test.ts` 4, `product-card.test.tsx` 2, `money-and-permissions.test.ts` 8, `cookie-consent.test.tsx` 4) |
| **Production Build** | `npm run build` (`next build`) | **Passed** — compiled cleanly; `40` app routes generated including `/icon.svg` and `/api/v1/privacy/consent` |
| **Live Integration Suite** | `node tests/integration/verify-live.mjs` | **Passed** (`ALL LIVE INTEGRATION CHECKS PASSED!`) |
| **Deep API/RBAC/Visual Audit** | Independent Playwright + Fetch audit script | **Passed** (CSRF `403`, customer registration/profile/address CRUD, `409` category/inventory guards, order cancellation releasing reserved stock, return request/moderation, CMS live resolution, CSV export, staff role/suspension `403`, `0` broken images, `0` HTTP `500`s, keyboard Tab focus, `prefers-reduced-motion`, all 8 viewports `320`–`1440px`) |
| **Playwright E2E Suite** | `npm run test:e2e` (`playwright test`, `workers: 1`) | **Passed** — `10 passed (3.7m)` across `desktop-chromium` and `mobile-390` (Storefront, Admin, and Cookie Consent suites) |

*Note on Playwright worker concurrency:* `playwright.config.ts` sets `workers: 1` because parallel Chromium workers can saturate the single-process local `prisma dev` PGlite proxy (`P1001`). Against a managed PostgreSQL 16 server, higher worker concurrency is supported.

---

## 2. Functional & Security Flows Independently Verified

1. **Public SSR, Metadata & Asset Hygiene:** `/`, `/products`, `/categories/seating`, `/products/nola-medium-black-soft-bonded-leather-executive-chair`, `/sitemap.xml`, `/robots.txt`, `/api/v1/docs`, and `/icon.svg` resolve cleanly; dot-extension asset paths like `/favicon.ico` return `404` cleanly without hitting Prisma CMS queries.
2. **Authentication, CSRF & RBAC Boundaries:**
   - Unauthenticated `/api/v1/admin/dashboard` returns `401`.
   - `CUSTOMER_SUPPORT` attempting `PATCH /api/v1/admin/orders` (`action: "refund"`) returns `403`.
   - Promoted `CONTENT_MANAGER` attempting `GET /api/v1/admin/staff` returns `403`.
   - Suspended staff user attempting `POST /api/v1/auth/login` returns `403`.
   - Requests with mismatched `Origin` or `Sec-Fetch-Site: cross-site` return `403`.
3. **Catalogue, Inventory & Stock Reservation Integrity:**
   - Admin product creation surfaces on `/api/v1/search`.
   - Spoofed non-image upload rejected with `400` via magic-byte check.
   - Cart quantity exceeding available stock returns `409`.
   - Category archive with active products returns `409`; inventory adjustment below `quantityReserved` returns `409`.
   - Pending order creation reserves `quantityReserved += 1`; customer cancellation releases `quantityReserved -= 1`.
4. **Coupons, Checkout, Retry, Returns & Webhook Idempotency:**
   - `WELCOME10` applied server-side; declined payment records `FAILED` and releases stock; retry via `POST /api/v1/orders/[id]` settles cleanly (`PAID`/`CONFIRMED`) without duplicate orders; duplicate webhook returns `200` (`alreadyProcessed: true`).
   - Full lifecycle `CONFIRMED` -> `PROCESSING` -> `DISPATCHED` -> `DELIVERED` -> customer `request_return` (`201`) -> admin `moderate_return` (`APPROVED`, `200`) verified.
5. **CMS, Enquiries & Subscribers:**
   - CMS page creation & publishing resolves live at `/[slug]`; contact enquiries persist; authorised `?export=subscribers_csv` returns valid CSV (`email,status,source,consentGivenAt,unsubscribedAt`).

---

## 3. Responsive Viewport & Visual Verification

Verified `document.documentElement.scrollWidth <= window.innerWidth` AND `complete && naturalWidth > 0` across **all 8 viewports (`320px`, `360px`, `390px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`)** on:
- **Storefront:** `/`, `/products`, `/products/ascot-electric-sit-stand-desk-oak-black-frame`, `/cart`, `/checkout`, `/contact` — **0 overflow defects, 0 broken images**.
- **Admin Console:** `/admin`, `/admin/products`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/customers`, `/admin/promotions`, `/admin/content`, `/admin/enquiries`, `/admin/staff`, `/admin/settings` — **0 overflow defects**.

---

## 4. Defects Identified & Fixed During Final Independent Audit

1. **Admin Dashboard 7-Day Revenue Chart UTC Off-By-One (`src/app/api/v1/admin/dashboard/route.ts`):** Local-timezone midnight (`setHours(0,0,0,0)`) shifted UTC `toISOString().slice(0,10)` buckets backward in `+05:30`, showing `£0.00` for today's settled orders. Fixed to `setUTCHours(0,0,0,0)` / `setUTCDate(...)`; verified `Thu 26` bar displays today's live settled revenue.
2. **Third-Party Promotional Watermark Assets (`prisma/seed.ts`, `hero-workspace.jpg`):** Replaced `furniture-banner2.jpg` (`WoodenStreet / up to 50% Off` banner) on `BF-FRN-DESK-SITSTAND` and `hero-workspace.jpg` with clean studio furniture photography (`/images/catalog/furniture-cat.jpg`, `/images/catalog/soft-seating-cat.jpg`), and updated existing DB `ProductImage` rows.
3. **Unpaid Order Cancellation Reservation Guard (`src/server/services/order.service.ts`):** Extended stock reservation release checks in `transitionOrderStatus` and `cancelCustomerOrder` to match both `PENDING` and `UNPAID` `paymentStatus` values.
4. **320px Horizontal Overflow on Admin Views (`AdminShell.tsx`, `admin/page.tsx`, `content/page.tsx`, `orders/page.tsx`, `staff/page.tsx`):** Added `min-w-0` on grid/flex containers, repositioned chart hover labels cleanly, and stacked/wrapped audit log timestamp rows on narrow mobile viewports.
5. **Local Prisma Dev Pooling & `/favicon.ico` `[slug]` Routing (`.env`, `src/app/icon.svg`, `[slug]/page.tsx`):** Pinned `.env` local Prisma Postgres host to `127.0.0.1:5432` with `pgbouncer=true&connection_limit=2&connect_timeout=10&pool_timeout=15`, added `src/app/icon.svg`, and short-circuited dot-extension slugs in `[slug]/page.tsx`.
6. **CSRF `Sec-Fetch-Site` Header Guard (`src/lib/auth.ts`):** Added explicit rejection (`403`) when `sec-fetch-site: cross-site`.
