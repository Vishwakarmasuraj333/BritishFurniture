import Link from "next/link";
import type { Metadata } from "next";
import {
  Rocket,
  RefreshCw,
  CreditCard,
  MessagesSquare,
  ArrowRight,
  Compass,
  Wrench,
  Star,
  Tag,
  Layers,
} from "lucide-react";
import { db } from "@/lib/db";
import { formatGbp } from "@/lib/money";
import {
  getNavigationCategories,
  queryProducts,
} from "@/server/services/catalogue.service";
import {
  DEFAULT_STORE_CONFIG,
  getStoreConfig,
} from "@/server/services/settings.service";
import { ProductCard } from "@/components/storefront/ProductCard";
import { HeroSlider, type HeroSlide } from "@/components/storefront/HeroSlider";
import { DepartmentShowcase } from "@/components/storefront/DepartmentShowcase";
import { ProductImage } from "@/components/ui/ProductImage";

const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: "fallback-hero-1",
    badgeText: "Special Offer",
    title: "Furniture For Sale — Up to 50% Off Selected Ranges",
    subtitle:
      "Commercial seating, executive chairs, soft seating, and tailored contract tables ready for rapid UK dispatch.",
    ctaText: "Explore Offers",
    ctaHref: "/products",
    imageUrl: "/images/banners/hero-slide-1-hd.jpg",
  },
  {
    id: "fallback-hero-2",
    badgeText: "Mega Sale",
    title: "Up to 50% Off Soft Seating & Sofa Collections",
    subtitle:
      "Acoustic reception sofas, modular waiting-room seating, and upholstered suites built for UK workplaces.",
    ctaText: "Shop Now",
    ctaHref: "/categories/soft-seating",
    imageUrl: "/images/banners/hero-slide-2-hd.jpg",
  },
  {
    id: "fallback-hero-3",
    badgeText: "Featured Seating",
    title: "Furniture You Will Love — Ergonomic & Studio Seating",
    subtitle:
      "Accent chairs, cantilevered visitor frames, and posture-certified task seating.",
    ctaText: "Buy Now",
    ctaHref: "/categories/seating",
    imageUrl: "/images/banners/hero-slide-3-hd.jpg",
  },
];

const DEFAULT_CATEGORY_TILES = [
  {
    id: "fallback-cat-furniture",
    name: "Furniture",
    slug: "furniture",
    imageUrl: "/images/catalog/furniture-cat.jpg",
  },
  {
    id: "fallback-cat-soft-seating",
    name: "Soft Seating",
    slug: "soft-seating",
    imageUrl: "/images/catalog/soft-seating-cat.jpg",
  },
  {
    id: "fallback-cat-seating",
    name: "Seating",
    slug: "seating",
    imageUrl: "/images/catalog/seating-cat.jpg",
  },
];

const DEFAULT_PROMO_BANNER = {
  id: "fallback-promo-1",
  badgeText: "Coordinated Fit-Outs",
  title: "Save on Complete Workstation Bundles",
  subtitle:
    "Matched cantilever desks, lockable steel pedestals, and breathable ergonomic task chairs ready for rapid dispatch.",
  ctaText: "Shop Bundles",
  ctaHref: "/categories/bundle",
  imageUrl: "/images/catalog/bundle-cat.jpg",
};

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "British Furniture | Commercial Seating, Desks & Workspace Furniture UK",
  description:
    "Shop ergonomic seating, executive chairs, soft seating, sit-stand desks, and complete workstation bundles from British Furniture in Southampton.",
};

async function loadHomeData(now: Date) {
  return Promise.all([
    getNavigationCategories(),
    queryProducts({ pageSize: 48 }),
    db.banner.findMany({
      where: { placement: "HERO", isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 6,
    }),
    db.banner.findMany({
      where: { placement: "PROMO_SECTION", isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 1,
    }),
    db.coupon.findMany({
      where: {
        isActive: true,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] }],
      },
      orderBy: { createdAt: "desc" },
      take: 2,
      select: {
        id: true,
        code: true,
        description: true,
        discountType: true,
        value: true,
        minOrderPence: true,
      },
    }),
    db.review.findMany({
      where: { status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { product: { select: { name: true, slug: true } } },
    }),
    getStoreConfig(),
  ]);
}

export default async function HomePage() {
  const now = new Date();
  let results: Awaited<ReturnType<typeof loadHomeData>>;
  try {
    results = await loadHomeData(now);
  } catch (firstErr) {
    try {
      await new Promise((r) => setTimeout(r, 150));
      results = await loadHomeData(now);
    } catch (retryErr) {
      console.error("[HomePage] Falling back after database load error:", retryErr ?? firstErr);
      results = [
        [],
        { items: [], total: 0, page: 1, pageSize: 48, totalPages: 0 },
        [],
        [],
        [],
        [],
        DEFAULT_STORE_CONFIG,
      ];
    }
  }
  const [
    categories,
    catalogueRes,
    heroBanners,
    promoBanners,
    activeCoupons,
    approvedReviews,
    config,
  ] = results;

  const displayHeroSlides =
    heroBanners.length > 0 ? heroBanners : DEFAULT_HERO_SLIDES;
  const promo = promoBanners[0] ?? DEFAULT_PROMO_BANNER;
  const furnitureCat = categories.find((c) => c.slug === "furniture");
  const softSeatingCat = categories.find((c) => c.slug === "soft-seating");
  const seatingCat = categories.find((c) => c.slug === "seating");
  const dbCategoryTiles = [furnitureCat, softSeatingCat, seatingCat].filter(
    (c): c is NonNullable<typeof c> => Boolean(c)
  );
  const promoCategoryTiles =
    dbCategoryTiles.length > 0 ? dbCategoryTiles : DEFAULT_CATEGORY_TILES;

  const allPublished = catalogueRes.items;
  const bestsellersRes = {
    items: allPublished.filter((p) => p.isBestseller).slice(0, 4),
  };
  const newArrivalsRes = {
    items: allPublished.filter((p) => p.isNewArrival).slice(0, 4),
  };
  const featuredRes = {
    items: allPublished.filter((p) => p.isFeatured).slice(0, 4),
  };
  const seatingSlugs = new Set([
    "seating",
    ...(seatingCat?.children.map((c) => c.slug) ?? []),
  ]);
  const furnitureSlugs = new Set([
    "furniture",
    ...(furnitureCat?.children.map((c) => c.slug) ?? []),
  ]);
  const seatingShowcaseRes = {
    items: allPublished
      .filter((p) => p.category?.slug && seatingSlugs.has(p.category.slug))
      .slice(0, 7),
  };
  const furnitureShowcaseRes = {
    items: allPublished
      .filter((p) => p.category?.slug && furnitureSlugs.has(p.category.slug))
      .slice(0, 7),
  };

  return (
    <div className="bf-animate-fade-in">
      {/* 1. Full-Width Promotional Hero Slider (DB-backed with resilient HD fallback) */}
      <HeroSlider slides={displayHeroSlides} />

      {/* 2. Clean White Trust & Service Icon Strip (Exact Reference Icons) */}
      <section
        aria-label="Delivery and support guarantees"
        className="bg-paper border-b border-border py-7 sm:py-8"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-8">
          <div className="group flex items-center gap-3.5 min-w-0">
            <Rocket
              className="w-8 h-8 text-burgundy shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5"
              strokeWidth={1.5}
            />
            <div>
              <h2 className="text-sm font-semibold text-charcoal leading-snug">
                Free Delivery
              </h2>
              <p className="text-xs text-stone mt-0.5">
                For all orders over {formatGbp(config.freeDeliveryThresholdPence)}
              </p>
            </div>
          </div>
          <div className="group flex items-center gap-3.5 min-w-0">
            <RefreshCw
              className="w-8 h-8 text-burgundy shrink-0 transition-transform duration-300 group-hover:rotate-45"
              strokeWidth={1.5}
            />
            <div>
              <h2 className="text-sm font-semibold text-charcoal leading-snug">
                {config.returnWindowDays} Days Return
              </h2>
              <p className="text-xs text-stone mt-0.5">
                If goods have problems
              </p>
            </div>
          </div>
          <div className="group flex items-center gap-3.5 min-w-0">
            <CreditCard
              className="w-8 h-8 text-burgundy shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5"
              strokeWidth={1.5}
            />
            <div>
              <h2 className="text-sm font-semibold text-charcoal leading-snug">
                Secure Payment
              </h2>
              <p className="text-xs text-stone mt-0.5">
                100% secure payment
              </p>
            </div>
          </div>
          <div className="group flex items-center gap-3.5 min-w-0">
            <MessagesSquare
              className="w-8 h-8 text-burgundy shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5"
              strokeWidth={1.5}
            />
            <div>
              <h2 className="text-sm font-semibold text-charcoal leading-snug">
                24/7 Support
              </h2>
              <p className="text-xs text-stone mt-0.5">
                Dedicated support · {config.supportPhone}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Category Banner Trio (Matching Reference Showcase) */}
      {promoCategoryTiles.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {promoCategoryTiles.map((cat) => (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="bf-shine-surface group relative rounded-2xl overflow-hidden border border-border bg-paper aspect-video flex items-start justify-between p-5 sm:p-6 shadow-2xs hover:shadow-md hover:border-burgundy/40 transition-all duration-300"
              >
                <div className="relative z-10 space-y-1">
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-charcoal group-hover:text-burgundy transition-colors">
                    {cat.name}
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all duration-200">
                    Explore <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <ProductImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-95 group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-linear-to-r from-paper/85 via-paper/35 to-transparent pointer-events-none" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. Architectural Intro & Quick Departments */}
      <section className="bg-paper border-y border-border py-7 mt-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-charcoal leading-tight">
              Architectural Workspace &amp; Contract Furniture
            </h1>
            <p className="text-xs sm:text-sm text-stone leading-relaxed">
              Ergonomic seating, sit-stand desks, and tailored reception soft seating engineered for enduring UK workplaces.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs sm:text-sm font-semibold hover:bg-burgundy-dark transition-colors shadow-xs"
            >
              Explore All Products
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/categories/bundle"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-ivory text-charcoal px-4 py-2.5 text-xs sm:text-sm font-semibold hover:bg-linen transition-colors"
            >
              Shop Bundles
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Interactive Split Department Showcases (Seating & Furniture) */}
      {seatingCat && seatingShowcaseRes.items.length > 0 && (
        <DepartmentShowcase
          title={seatingCat.name}
          categorySlug={seatingCat.slug}
          subcategories={seatingCat.children}
          spotlight={seatingShowcaseRes.items[0] ?? null}
          products={seatingShowcaseRes.items.slice(1, 7)}
        />
      )}

      {furnitureCat && furnitureShowcaseRes.items.length > 0 && (
        <DepartmentShowcase
          title={furnitureCat.name}
          categorySlug={furnitureCat.slug}
          subcategories={furnitureCat.children}
          spotlight={furnitureShowcaseRes.items[0] ?? null}
          products={furnitureShowcaseRes.items.slice(1, 7)}
        />
      )}

      {/* 3. Curated Workspace Zones (Database Categories) */}
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
              Departments
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal mt-1">
              Curated by Workspace Zone
            </h2>
          </div>
          <Link
            href="/products"
            className="text-xs uppercase tracking-widest font-semibold text-burgundy hover:underline inline-flex items-center gap-1.5"
          >
            Browse Full Catalogue <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="group bg-paper border border-border rounded-2xl overflow-hidden flex flex-col hover:shadow-lg hover:border-oak/50 transition-all duration-300"
            >
              <Link
                href={`/categories/${cat.slug}`}
                className="bf-shine-surface relative block aspect-4/3 bg-white overflow-hidden"
              >
                <ProductImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                />
              </Link>
              <div className="p-6 flex flex-col flex-1">
                <Link
                  href={`/categories/${cat.slug}`}
                  className="font-serif text-2xl font-semibold text-charcoal group-hover:text-burgundy transition-colors"
                >
                  {cat.name}
                </Link>
                {cat.children.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {cat.children.slice(0, 4).map((sub) => (
                      <li key={sub.id}>
                        <Link
                          href={`/categories/${sub.slug}`}
                          className="inline-block rounded-full bg-ivory border border-border px-2.5 py-1 text-[11px] text-stone hover:border-burgundy hover:text-burgundy transition-colors"
                        >
                          {sub.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2.5 text-xs text-stone leading-relaxed">
                    Coordinated desk, pedestal &amp; chair sets.
                  </p>
                )}
                <Link
                  href={`/categories/${cat.slug}`}
                  className="mt-auto pt-5 text-xs font-semibold text-burgundy inline-flex items-center gap-1.5 hover:underline"
                >
                  Explore {cat.name} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
        </section>
      )}

      {/* 4. Active Promotional Offers (Rendered strictly from active DB Coupons) */}
      {activeCoupons.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
          <div className="rounded-3xl bg-paper border border-border p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold inline-flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" /> Active Trade &amp; Basket Offers
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-charcoal">
                Verified Promotional Codes
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full lg:w-auto">
              {activeCoupons.map((coupon) => (
                <div
                  key={coupon.id}
                  className="rounded-2xl bg-linen border border-oak/40 px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-burgundy">
                      {coupon.code}
                    </p>
                    <p className="text-xs text-stone mt-0.5">
                      {coupon.description ??
                        (coupon.discountType === "PERCENTAGE"
                          ? `${coupon.value}% off orders over ${formatGbp(coupon.minOrderPence)}`
                          : `${formatGbp(coupon.value)} off orders over ${formatGbp(coupon.minOrderPence)}`)}
                    </p>
                  </div>
                  <Link
                    href="/products"
                    className="text-xs font-semibold text-charcoal hover:text-burgundy shrink-0"
                  >
                    Shop →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. Commercial Bestsellers */}
      {bestsellersRes.items.length > 0 && (
        <section className="bg-linen/70 border-y border-border py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
                  Most Specified
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal mt-1">
                  Commercial Bestsellers
                </h2>
              </div>
              <Link
                href="/products?bestseller=true"
                className="text-xs uppercase tracking-widest font-semibold text-burgundy hover:underline inline-flex items-center gap-1.5"
              >
                View All Bestsellers <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {bestsellersRes.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Admin-Controlled Promotional Feature Banner */}
      {promo && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="bg-charcoal text-ivory rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center border border-border shadow-xl">
            <div className="lg:col-span-7 p-8 sm:p-14 space-y-5">
              {promo.badgeText && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-oak/20 text-oak border border-oak/40 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest">
                  <Layers className="w-3.5 h-3.5" />
                  {promo.badgeText}
                </span>
              )}
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold leading-tight">
                {promo.title}
              </h2>
              {promo.subtitle && (
                <p className="text-ivory/80 text-sm sm:text-base max-w-xl leading-relaxed">
                  {promo.subtitle}
                </p>
              )}
              {promo.ctaHref && (
                <div className="pt-2">
                  <Link
                    href={promo.ctaHref}
                    className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-6 py-3.5 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
                  >
                    {promo.ctaText ?? "Shop Offer"}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
            <div className="bf-shine-surface lg:col-span-5 h-72 lg:h-full bg-white flex items-center justify-center p-8 group">
              <ProductImage
                src={promo.imageUrl ?? "/images/catalog/bundle-cat.jpg"}
                alt={promo.title}
                className="w-full h-full max-h-80 object-contain transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </div>
          </div>
        </section>
      )}

      {/* 7. New Arrivals & Recommendations */}
      {(newArrivalsRes.items.length > 0 || featuredRes.items.length > 0) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-16">
          {newArrivalsRes.items.length > 0 && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
                    Recently Added
                  </p>
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal mt-1">
                    New Arrivals
                  </h2>
                </div>
                <Link
                  href="/products?newArrival=true"
                  className="text-xs uppercase tracking-widest font-semibold text-burgundy hover:underline inline-flex items-center gap-1.5"
                >
                  View New Arrivals <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {newArrivalsRes.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          )}

          {featuredRes.items.length > 0 && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
                    Architect Recommendations
                  </p>
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal mt-1">
                    Featured Specifications
                  </h2>
                </div>
                <Link
                  href="/products?featured=true"
                  className="text-xs uppercase tracking-widest font-semibold text-burgundy hover:underline inline-flex items-center gap-1.5"
                >
                  All Featured <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {featuredRes.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 8. Bespoke Services & Installation Estimator */}
      <section className="bg-paper border-t border-border py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="rounded-3xl border border-border bg-ivory p-8 sm:p-10 flex flex-col justify-between hover:border-oak/60 transition-colors">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-burgundy-soft text-burgundy flex items-center justify-center mb-5">
                <Compass className="w-6 h-6" />
              </div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-burgundy font-semibold mb-2">
                Commercial Projects
              </p>
              <h2 className="font-serif text-3xl font-semibold text-charcoal mb-3">
                Bespoke Fit-Outs &amp; Special Orders
              </h2>
              <p className="text-sm text-stone leading-relaxed">
                Furnishing a boardroom, architectural studio, or multi-floor headquarters? Request custom upholstery fabrics, space planning, and bulk trade pricing directly from our Southampton team.
              </p>
            </div>
            <div className="mt-8">
              <Link
                href="/contact?type=BESPOKE"
                className="inline-flex items-center gap-2 rounded-xl border border-burgundy text-burgundy px-6 py-3 text-xs uppercase tracking-wider font-semibold hover:bg-burgundy hover:text-paper transition-colors"
              >
                Request Bespoke Quote
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-ivory p-8 sm:p-10 flex flex-col justify-between hover:border-oak/60 transition-colors">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-charcoal text-ivory flex items-center justify-center mb-5">
                <Wrench className="w-6 h-6" />
              </div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-burgundy font-semibold mb-2">
                On-Site Logistics
              </p>
              <h2 className="font-serif text-3xl font-semibold text-charcoal mb-3">
                Installation &amp; Assembly Estimator
              </h2>
              <p className="text-sm text-stone leading-relaxed">
                Calculate indicative on-site fitting time for desks, ergonomic seating, and acoustic booths before submitting your site postcode for a confirmed commercial installation quote.
              </p>
            </div>
            <div className="mt-8">
              <Link
                href="/services/install-calculator"
                className="inline-flex items-center gap-2 rounded-xl bg-charcoal text-ivory px-6 py-3 text-xs uppercase tracking-wider font-semibold hover:bg-burgundy transition-colors"
              >
                Open Install Calculator
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Verified Customer Reviews (rendered ONLY when approved DB reviews exist) */}
      {approvedReviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-border">
          <div className="mb-8">
            <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
              Client Feedback
            </p>
            <h2 className="font-serif text-3xl font-semibold text-charcoal mt-1">
              Verified Customer Reviews
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {approvedReviews.map((r) => (
              <div
                key={r.id}
                className="bg-paper border border-border rounded-2xl p-6 space-y-3"
              >
                <div className="flex items-center gap-1 text-oak">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <h3 className="font-semibold text-sm text-charcoal">{r.title}</h3>
                <p className="text-xs text-stone leading-relaxed">{r.body}</p>
                <div className="pt-3 border-t border-border/60 text-[11px] text-stone flex items-center justify-between">
                  <span>{r.authorName}</span>
                  {r.isVerifiedPurchase && (
                    <span className="text-sage font-semibold">Verified Buyer</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
