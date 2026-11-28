import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import {
  getNavigationCategories,
  queryProducts,
} from "@/server/services/catalogue.service";
import { getFallbackCategoryBySlug } from "@/lib/catalog-fallback";
import { CatalogueBrowser } from "@/components/storefront/CatalogueBrowser";

export const dynamic = "force-dynamic";

async function loadCategory(slug: string) {
  try {
    const cat = await db.category.findUnique({
      where: { slug },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        children: {
          where: { isArchived: false },
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true, slug: true },
        },
      },
    });
    if (cat) return cat;
    const totalCats = await db.category.count();
    if (totalCats === 0) return getFallbackCategoryBySlug(slug);
    return null;
  } catch {
    return getFallbackCategoryBySlug(slug);
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await loadCategory(slug);
  if (!cat || cat.isArchived) return { title: "Category Not Found" };
  return {
    title: cat.seoTitle ?? cat.name,
    description:
      cat.seoDescription ??
      cat.description ??
      `Explore ${cat.name} at British Furniture.`,
    alternates: { canonical: `/categories/${cat.slug}` },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? sp[k] : undefined);
  const num = (k: string) => {
    const v = str(k);
    return v && Number.isFinite(Number(v)) ? Number(v) : undefined;
  };

  const category = await loadCategory(slug);

  if (!category || category.isArchived) {
    notFound();
  }

  const [result, rootCategories] = await Promise.all([
    queryProducts({
      categorySlug: slug,
      minPricePence: num("minPrice"),
      maxPricePence: num("maxPrice"),
      inStockOnly: str("inStock") === "true",
      attributeValue: str("attr"),
      sort: (str("sort") as never) ?? "featured",
      page: num("page") ?? 1,
      pageSize: 12,
    }),
    getNavigationCategories(),
  ]);

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "/" },
      ...(category.parent
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: category.parent.name,
              item: `/categories/${category.parent.slug}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: category.parent ? 3 : 2,
        name: category.name,
        item: `/categories/${category.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <nav aria-label="Breadcrumb" className="text-xs text-stone flex items-center gap-2">
          <Link href="/" className="hover:text-burgundy">
            Home
          </Link>
          <span>/</span>
          {category.parent && (
            <>
              <Link
                href={`/categories/${category.parent.slug}`}
                className="hover:text-burgundy"
              >
                {category.parent.name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-charcoal font-medium">{category.name}</span>
        </nav>
      </div>

      <Suspense fallback={<div className="p-12 text-center text-stone">Loading category…</div>}>
        <CatalogueBrowser
          title={category.name}
          description={category.description}
          basePath={`/categories/${category.slug}`}
          products={result.items}
          total={result.total}
          page={result.page}
          totalPages={result.totalPages}
          subcategories={category.children}
          allRootCategories={rootCategories}
          activeCategorySlug={category.parent ? category.parent.slug : category.slug}
        />
      </Suspense>
    </>
  );
}
