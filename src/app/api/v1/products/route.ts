import { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api-response";
import { queryProducts } from "@/server/services/catalogue.service";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const minPrice = sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined;
    const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined;

    const result = await queryProducts({
      categorySlug: sp.get("category") ?? undefined,
      search: sp.get("q") ?? undefined,
      minPricePence: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPricePence: Number.isFinite(maxPrice) ? maxPrice : undefined,
      inStockOnly: sp.get("inStock") === "true",
      featuredOnly: sp.get("featured") === "true",
      bestsellerOnly: sp.get("bestseller") === "true",
      newArrivalOnly: sp.get("newArrival") === "true",
      bundleOnly: sp.get("bundle") === "true",
      attributeValue: sp.get("attr") ?? undefined,
      sort: (sp.get("sort") as never) ?? "featured",
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 12),
    });

    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
