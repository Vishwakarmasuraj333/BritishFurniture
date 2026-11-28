import { Suspense } from "react";
import type { Metadata } from "next";
import {
  getNavigationCategories,
  queryProducts,
} from "@/server/services/catalogue.service";
import { CatalogueBrowser } from "@/components/storefront/CatalogueBrowser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "All Commercial & Office Furniture",
  description:
    "Browse the full British Furniture catalogue: ergonomic seating, soft seating sofas, electric desks, pedestals, and workstation bundles.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? sp[k] : undefined);
  const num = (k: string) => {
    const v = str(k);
    return v && Number.isFinite(Number(v)) ? Number(v) : undefined;
  };

  const [result, rootCategories] = await Promise.all([
    queryProducts({
      search: str("q"),
      minPricePence: num("minPrice"),
      maxPricePence: num("maxPrice"),
      inStockOnly: str("inStock") === "true",
      bestsellerOnly: str("bestseller") === "true",
      newArrivalOnly: str("newArrival") === "true",
      featuredOnly: str("featured") === "true",
      bundleOnly: str("bundle") === "true",
      attributeValue: str("attr"),
      sort: (str("sort") as never) ?? "featured",
      page: num("page") ?? 1,
      pageSize: 12,
    }).catch(() => ({
      items: [],
      total: 0,
      page: num("page") ?? 1,
      pageSize: 12,
      totalPages: 0,
    })),
    getNavigationCategories().catch(() => []),
  ]);

  return (
    <Suspense fallback={<div className="p-12 text-center text-stone">Loading catalogue…</div>}>
      <CatalogueBrowser
        title="All Furniture & Seating"
        description="Explore commercial seating, soft seating, desks, storage, and complete workstation bundles crafted for UK offices."
        basePath="/products"
        products={result.items}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
        allRootCategories={rootCategories}
      />
    </Suspense>
  );
}
