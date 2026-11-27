# British Furniture — Stage 1 Website Audit, Requirements & Magento Migration Plan

## 1. Existing Website Audit (`https://britishfurnitures.co.uk/`)

### Platform & Technical Findings
- **Current Platform:** Magento 2 with MageBig Martfury theme (`MageBig/martfury_layout01`).
- **Critical Issues Found During Live Audit:**
  1. **SEO & Metadata Defects:** Homepage `<title>` is `"Home page"` and `<meta name="description">` is `"Most powerful Magento theme for your store online"` (unconfigured theme defaults).
  2. **Broken Sitemap & Subpage Routing:** `/robots.txt` advertises `Sitemap: https://britishfurnitures.co.uk/sitemap.xml`, which returns `404 Not Found`. Direct requests to category, product, and CMS URLs (`/products/seating.html`, `/about-us/`, `/contact/`, `/services/`, etc.) currently return `404 Not Found` from Apache/Magento.
  3. **Leaked Raw JSON Bug on Homepage:** A raw JSON config string (`{"store":"1","currency":"GBP","displayTaxes":"1","displayWeee":"1","allowWishlist":true}`) renders visibly above the newsletter section (confirmed in mobile screenshot #3).
  4. **Currency & Policy Inconsistency:** Trust banner states `"Free Delivery — For all orders over $99"` using USD (`$`) instead of GBP (`£`), and `"90 Days Return — If goods have problems"`.
  5. **Mobile UX Issues:** Mega-menu dropdown overlaps hero content awkwardly, small touch targets, truncated product titles, and dated promotional banner styling.
  6. **Popup Behaviour:** Newsletter popup (`"Get 25% Discount"`) appears immediately over mobile content with `"Don't show this popup"` checkbox and close button.

### Preserved Brand & Navigation Taxonomy
- **Brand Name:** British Furniture (`britishfurnitures.co.uk`)
- **Verified Public Contact Details:**
  - Phone: `03303209609` (listed as 24/7 support on site)
  - Email: `trade@britishfurniture.co.uk`
  - Address: `12 Shirley Road, Southampton, SO15 3EU, United Kingdom`
- **Top-Level Navigation:**
  - `Products` -> `Bundle`, `Seating`, `Soft Seating`, `Furniture`
  - `Services` -> `Install Calculator`, `Bespoke Services`, `Customer Service`, `Special Orders`
  - `About Us` -> `Who We Are`, `Meet The Team`, `We Care`, `News`, `Merchandise`
  - `Contact` -> `/contact`
- **Observed Category Tree:**
  - **Seating:** Accessory, Visitor Chairs, Conference Chairs, Reception Chairs, Executive Chairs, Posture Chairs, Heavy Duty Chairs, Task & Operator Chairs
  - **Soft Seating:** Armchairs, Swivel Armchair, Sofas, Privacy Booths, Unit Seating, Wide Chairs, Ottomans
  - **Furniture:** Desks, Corner Desks, Workstations, Height Adjustable Desks, Desk Extensions, Desk Accessories, Tables, Shaped Tables, Boardroom & Conference Tables, Folding Tables, Bistro Tables, Storage, Pedestals, Monitor Arms, Floor Screens, Desktop Screens, Protection Screen, Acoustic Baffles, Presentation, Display, Display Accessories, Training, Electrical Accessories, Coat Stands, Security
  - **Bundle:** Complete desk + pedestal + task chair workstation bundles (e.g., *Impulse 1600/800* bundles at £990.00)
- **Observed Product Catalogue Sample (GBP):**
  - *Spry Stool Black Frame Black Fabric* (£908.00)
  - *Nola Medium Black Soft Bonded Leather Executive Chair* (£349.00)
  - *Jackson Black Leather High Back Executive Chair* (£320.00)
  - *Esme Blue Fabric Posture Chair With Height Adjustable Arms* (£367.00)
  - *Jet Black Fabric Executive Chair* (£403.00)
  - *Barcelona Deluxe Black Leather Operator Chair* (£517.00)
  - *Barcelona Deluxe Blue Fabric Operator Chair* (£236.00)
  - *Chiro High Back Black* (£569.00)
  - *Steel Slim Mobile Pedestal Black* (£345.00)
  - *Ottawa 122cm Wide* Soft Seating range (£689.00–£1,010.00)
  - *Impulse Desktop Modules* (£112.00–£366.00)
  - *Impulse 1600/800 Cantilever Desk Bundles* (£990.00)

---

## 2. Unknown Business Rules Flagged for Client Approval

Before production cutover, the client must confirm and configure the following via `/admin/settings` and `/admin/promotions`:
1. **Free Delivery Threshold & Zone Charges:** Current site shows `$99` (likely an unedited US theme default). Configure approved GBP threshold (e.g. £250 or £500 ex/inc VAT) and mainland UK / Highlands / Islands shipping rates.
2. **VAT Display & Pricing Policy:** Confirm whether catalogue prices are **inclusive or exclusive of 20% UK VAT** (B2C vs B2B trade pricing — note the contact email is `trade@britishfurniture.co.uk` and Magento leaked `displayTaxes: "1"`).
3. **Return Window & Restocking Policy:** Confirm whether the **90-day return** banner applies to all products or excludes bespoke/made-to-order items.
4. **Newsletter Discount Validity:** Confirm whether a **25% discount** coupon is genuinely active or should be adjusted/disabled in Promotions & Popup settings.
5. **Installation Calculator Rules:** Confirm per-item or percentage-based installation rates, minimum call-out fee, and regional coverage before issuing binding quotes.
6. **Payment Gateway Credentials:** Confirm Stripe UK (or SagePay/Opayo/PayPal) merchant account and webhook secrets. Until configured, checkout runs in explicitly labelled **Development Test Payment Mode**.

---

## 3. Magento Migration Strategy

### Access Prerequisites (To Verify with Client)
- Magento 2 Admin Panel credentials & Read-Only REST API Token (`/rest/V1/...`)
- MySQL database export (`catalog_product_entity`, `catalog_category_entity`, `sales_order`, `customer_entity` — excluding password hashes or using password-reset migration)
- `/pub/media/catalog/product/` media archive
- DNS (`britishfurnitures.co.uk`) & transactional SMTP records

### 10-Step Migration Plan
1. **Source-System Inventory:** Export all SKUs, attribute sets, category trees, CMS blocks, and URL rewrites (`url_rewrite` table).
2. **Field Mapping:** Map Magento `sku`, `price`, `special_price`, `qty` -> Prisma `Product` / `ProductVariant` (minor GBP pence) and `Inventory`.
3. **Category & Product Import:** Idempotent CLI import script matching on `sku` and `slug`, preserving parent-child hierarchy.
4. **Image Migration:** Copy `/pub/media/` assets to S3-compatible object storage (or `/public/uploads/` in dev), verify MIME types & dimensions, rewrite URLs.
5. **SKU & Variant Validation:** Detect duplicate SKUs, missing configurable parent/child links, and zero/negative prices.
6. **Price & Inventory Validation:** Reconcile GBP penny totals and stock counts against Magento export totals.
7. **Customer & Order Migration (Optional/Phased):** Migrate customer profiles & historical order summaries if legally consented; **force secure password reset** on first login (never migrate weak MD5/SHA Magento hashes as active auth).
8. **URL Mapping & 301 Redirects:** Preserve `/products/<category>.html` and `/<product-slug>.html` via Next.js `redirects()` / middleware mapping to `/categories/<slug>` and `/products/<slug>`.
9. **Reconciliation Report:** Compare SKU counts, category counts, and price sums pre- and post-import.
10. **Cutover & Rollback Plan:** Deploy to staging -> run smoke tests & acceptance checklist -> lower DNS TTL -> cut over -> keep Magento read-only snapshot for 14-day instant DNS rollback if required.
