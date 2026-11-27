# British Furniture — Demo Removal & Data Integrity Audit

**Audit Date:** 2026-11-26

## Purpose

Independently verify that storefront pages, catalogue listings, admin analytics, customer reviews, promotions, and checkout flows rely exclusively on PostgreSQL records and honest runtime state without fake metrics, hardcoded products, or disguised live charges.

---

## Audit Verification Matrix

| Area | Verification Outcome | Direct Evidence |
|---|---|---|
| **Static Scan (`src/`)** | **0 `TODO`/`FIXME`/hardcoded live keys** | Codebase search found `0` `TODO`/`FIXME`/`sk_live`/`rk_live`/`whsec_` strings; `dangerouslySetInnerHTML` appears only for JSON-LD structured data `<script type="application/ld+json">` on `categories/[slug]` and `products/[slug]`. |
| **Product Catalogue & Pricing** | **Real PostgreSQL Records** | Storefront products, variants, categories, attributes, and GBP minor-unit integers (`pricePence`, `compareAtPricePence`) query via `catalogue.service.ts`. Save percentages compute solely from persisted prices. |
| **Brand & Product Assets** | **Authentic Logo & Clean Photography** | Official `public/brand/british-furniture-logo.png` integrated across header/footer/admin; third-party watermarked placeholder (`furniture-banner2.jpg`) removed from seed and database `ProductImage` rows. |
| **Admin Dashboard & Charts** | **Real DB Aggregations Only** | KPI totals, UTC-aligned 7-day daily revenue chart, order status bars, category sales, and stock health derive strictly from `Order`, `OrderItem`, `Refund`, `Inventory`, `Enquiry`, `ReturnRequest`, `Review`, and `AuditLog`. |
| **Customer Reviews** | **Zero Fake Reviews** | `prisma/seed.ts` seeds `0` reviews; UI displays reviews strictly for `status === "APPROVED"` DB records. |
| **Promotions & Policies** | **DB-Validated Codes & Settings** | Coupons (`WELCOME10`, `OFFICE50`) validate server-side in PostgreSQL; free UK delivery threshold (`£250.00`) and return window (`30` days) load from `StoreSetting`. |
| **Payments (`dev_sandbox`)** | **Explicit Test-Mode Labelling** | When Stripe UK keys are unset (`PAYMENT_PROVIDER="dev_sandbox"`), `/checkout` and `/orders/[id]` prominently display a Development Test Payment Adapter notice (`isTestTransaction: true`) and never collect/store card numbers or CVVs. |
