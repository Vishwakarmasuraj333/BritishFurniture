"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { SlidersHorizontal, RotateCcw, X } from "lucide-react";
import { ProductCard, ProductCardData } from "./ProductCard";
import { useOptionalCookieConsent } from "@/components/providers/CookieConsentProvider";

interface CatalogueBrowserProps {
  title: string;
  description?: string | null;
  basePath: string;
  products: ProductCardData[];
  total: number;
  page: number;
  totalPages: number;
  subcategories?: Array<{ id: string; name: string; slug: string }>;
  allRootCategories?: Array<{ id: string; name: string; slug: string }>;
  activeCategorySlug?: string;
}

export function CatalogueBrowser({
  title,
  description,
  basePath,
  products,
  total,
  page,
  totalPages,
  subcategories = [],
  allRootCategories = [],
  activeCategorySlug,
}: CatalogueBrowserProps) {
  const router = useRouter();
  const sp = useSearchParams();
  const cookieCtx = useOptionalCookieConsent();

  const currentSort = sp.get("sort") ?? "featured";
  const inStockOnly = sp.get("inStock") === "true";
  const currentQ = sp.get("q") ?? "";
  const minPrice = sp.get("minPrice") ?? "";
  const maxPrice = sp.get("maxPrice") ?? "";
  const currentAttr = sp.get("attr") ?? "";

  function updateFilter(updates: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (!("page" in updates)) {
      next.delete("page");
    }
    if (cookieCtx?.hasConsentFor("functional")) {
      const nextSort = next.get("sort") ?? "featured";
      const nextInStock = next.get("inStock") === "true";
      if (
        nextSort === "featured" ||
        nextSort === "price_asc" ||
        nextSort === "price_desc" ||
        nextSort === "newest" ||
        nextSort === "name_asc"
      ) {
        cookieCtx.updateFunctionalPrefs({
          preferredSort: nextSort,
          preferredInStockOnly: nextInStock,
        });
      }
    }
    const qs = next.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  const activeChips: Array<{ label: string; onClear: () => void }> = [];
  if (inStockOnly) {
    activeChips.push({
      label: "In Stock Only",
      onClear: () => updateFilter({ inStock: null }),
    });
  }
  if (minPrice || maxPrice) {
    activeChips.push({
      label: `Price: ${minPrice ? `£${Number(minPrice) / 100}` : "£0"} – ${maxPrice ? `£${Number(maxPrice) / 100}` : "Any"}`,
      onClear: () => updateFilter({ minPrice: null, maxPrice: null }),
    });
  }
  if (currentAttr) {
    activeChips.push({
      label: `Material / Finish: ${currentAttr}`,
      onClear: () => updateFilter({ attr: null }),
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 bf-animate-fade-in">
      {/* Editorial Header */}
      <div className="rounded-3xl bg-linen/70 border border-border p-6 sm:p-10 mb-8">
        <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold mb-2">
          British Furniture Catalogue
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-charcoal leading-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-3 text-sm sm:text-base text-stone max-w-3xl leading-relaxed">
            {description}
          </p>
        )}

        {subcategories.length > 0 && (
          <div className="mt-6 pt-5 border-t border-border/80 flex flex-wrap gap-2">
            {subcategories.map((sub) => (
              <Link
                key={sub.id}
                href={`/categories/${sub.slug}`}
                className="rounded-full border border-border bg-paper px-4 py-1.5 text-xs font-medium text-charcoal hover:border-burgundy hover:text-burgundy transition-colors shadow-2xs"
              >
                {sub.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Filters & Sorting Toolbar */}
      <div className="bg-paper border border-border rounded-2xl p-4 sm:p-5 mb-6 space-y-3 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-charcoal mr-1">
              <SlidersHorizontal className="w-4 h-4 text-burgundy" />
              Refine:
            </span>

            {allRootCategories.length > 0 && (
              <select
                aria-label="Filter by department"
                value={activeCategorySlug ?? ""}
                onChange={(e) => {
                  const slug = e.target.value;
                  router.push(slug ? `/categories/${slug}` : "/products");
                }}
                className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs font-medium text-charcoal focus:border-burgundy focus:outline-none"
              >
                <option value="">All Departments</option>
                {allRootCategories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            <label className="inline-flex items-center gap-2 text-xs font-medium text-charcoal cursor-pointer select-none px-3.5 py-2 rounded-xl border border-border bg-ivory hover:bg-linen/60 transition-colors">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) =>
                  updateFilter({ inStock: e.target.checked ? "true" : null })
                }
                className="rounded border-border text-burgundy"
              />
              In Stock Only
            </label>

            <select
              aria-label="Filter by price range"
              value={minPrice || maxPrice ? `${minPrice}-${maxPrice}` : ""}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  updateFilter({ minPrice: null, maxPrice: null });
                } else {
                  const [min, max] = val.split("-");
                  updateFilter({
                    minPrice: min || null,
                    maxPrice: max || null,
                  });
                }
              }}
              className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs font-medium text-charcoal focus:border-burgundy focus:outline-none"
            >
              <option value="">Any Price (GBP)</option>
              <option value="0-35000">Under £350</option>
              <option value="35000-70000">£350 – £700</option>
              <option value="70000-">£700+</option>
            </select>

            <select
              aria-label="Filter by finish or material"
              value={currentAttr}
              onChange={(e) => updateFilter({ attr: e.target.value || null })}
              className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs font-medium text-charcoal focus:border-burgundy focus:outline-none"
            >
              <option value="">Any Finish / Material</option>
              <option value="Black">Black Finish</option>
              <option value="Blue">Royal Blue</option>
              <option value="Leather">Leather</option>
              <option value="Fabric">Commercial Fabric</option>
              <option value="Oak">Oak</option>
            </select>

            {(inStockOnly || minPrice || maxPrice || currentQ || currentAttr) && (
              <button
                type="button"
                onClick={() => router.push(basePath)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy hover:underline px-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-4 text-xs border-t lg:border-t-0 border-border pt-3 lg:pt-0">
            <span className="text-stone tabular-nums">
              Showing <strong className="text-charcoal">{products.length}</strong> of{" "}
              <strong className="text-charcoal">{total}</strong> pieces
            </span>
            <label className="inline-flex items-center gap-2">
              <span className="text-stone">Sort:</span>
              <select
                aria-label="Sort products"
                value={currentSort}
                onChange={(e) => updateFilter({ sort: e.target.value })}
                className="rounded-xl border border-border bg-ivory px-3.5 py-2 font-medium text-charcoal focus:border-burgundy focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest Arrivals</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </label>
          </div>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-border/60">
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.onClear}
                className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-soft text-burgundy px-3 py-1 text-[11px] font-semibold hover:bg-burgundy hover:text-paper transition-colors"
              >
                {chip.label}
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid or Empty State */}
      {products.length === 0 ? (
        <div className="bg-paper border border-border rounded-3xl p-10 sm:p-14 text-center max-w-xl mx-auto">
          <h2 className="font-serif text-3xl font-semibold text-charcoal mb-2">
            No matching furniture found
          </h2>
          <p className="text-sm text-stone mb-7 leading-relaxed">
            Try clearing active price or material filters, or speak with our Southampton trade desk to source bespoke finishes.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/products"
              className="rounded-xl bg-burgundy text-paper px-6 py-3 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
            >
              Browse All Products
            </Link>
            <Link
              href="/contact?type=BESPOKE"
              className="rounded-xl border border-border bg-ivory px-6 py-3 text-sm font-medium text-charcoal hover:bg-linen transition-colors"
            >
              Request Bespoke Sourcing
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="mt-12 flex items-center justify-center gap-2"
            >
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => updateFilter({ page: String(pNum) })}
                    aria-current={pNum === page ? "page" : undefined}
                    className={`min-w-[40px] h-10 px-3.5 rounded-xl text-sm font-semibold border transition-colors tabular-nums ${
                      pNum === page
                        ? "bg-burgundy border-burgundy text-paper shadow-xs"
                        : "bg-paper border-border text-charcoal hover:bg-linen"
                    }`}
                  >
                    {pNum}
                  </button>
                )
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
