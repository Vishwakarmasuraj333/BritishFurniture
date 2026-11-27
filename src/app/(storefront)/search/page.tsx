import { Suspense } from "react";
import type { Metadata } from "next";
import {
  getNavigationCategories,
  queryProducts,
} from "@/server/services/catalogue.service";
import { CatalogueBrowser } from "@/components/storefront/CatalogueBrowser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search Catalogue",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawQ = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const str = (k: string) => (typeof sp[k] === "string" ? sp[k] : undefined);
  const num = (k: string) => {
    const v = str(k);
    return v && Number.isFinite(Number(v)) ? Number(v) : undefined;
  };

  const [result, rootCategories] = await Promise.all([
    queryProducts({
      search: rawQ,
      minPricePence: num("minPrice"),
      maxPricePence: num("maxPrice"),
      inStockOnly: str("inStock") === "true",
      sort: (str("sort") as never) ?? "featured",
      page: num("page") ?? 1,
      pageSize: 12,
    }),
    getNavigationCategories(),
  ]);

  return (
    <Suspense fallback={<div className="p-12 text-center text-stone">Searching…</div>}>
      <CatalogueBrowser
        title={rawQ ? `Search Results for “${rawQ}”` : "Search Catalogue"}
        description={
          rawQ
            ? `${result.total} matching product(s) found.`
            : "Enter a product name, category, or SKU to search."
        }
        basePath="/search"
        products={result.items}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
        allRootCategories={rootCategories}
      />
    </Suspense>
  );
}
