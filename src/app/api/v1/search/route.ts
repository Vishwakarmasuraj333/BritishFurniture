import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk } from "@/lib/api-response";
import { queryProducts } from "@/server/services/catalogue.service";
import { getFallbackNavCategories } from "@/lib/catalog-fallback";

export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
    const mode = req.nextUrl.searchParams.get("mode") ?? "full";

    if (!q) {
      return apiOk({ products: [], categories: [], total: 0 });
    }

    let categories: Array<{ id: string; name: string; slug: string }> = [];
    try {
      categories = await db.category.findMany({
        where: {
          isArchived: false,
          name: { contains: q, mode: "insensitive" },
        },
        take: 5,
        select: { id: true, name: true, slug: true },
      });
    } catch {
      const needle = q.toLowerCase();
      categories = getFallbackNavCategories()
        .flatMap((root) => [
          { id: root.id, name: root.name, slug: root.slug },
          ...root.children.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
        ])
        .filter((c) => c.name.toLowerCase().includes(needle))
        .slice(0, 5);
    }

    const result = await queryProducts({
      search: q,
      page: Number(req.nextUrl.searchParams.get("page") ?? 1),
      pageSize: mode === "suggest" ? 6 : 12,
      sort: (req.nextUrl.searchParams.get("sort") as never) ?? "featured",
    });

    return apiOk({
      products: result.items,
      categories,
      total: result.total,
      page: result.page,
      totalPages: result.totalPages,
    });
  } catch (err) {
    return apiError(err);
  }
}
