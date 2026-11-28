import { cache } from "react";
import { Prisma, ProductStatus } from "@prisma/client";
import { db } from "@/lib/db";
import {
  getFallbackNavCategories,
  getFallbackProductBySlug,
  queryFallbackProducts,
} from "@/lib/catalog-fallback";

export interface ProductQueryOptions {
  categorySlug?: string;
  search?: string;
  minPricePence?: number;
  maxPricePence?: number;
  inStockOnly?: boolean;
  featuredOnly?: boolean;
  bestsellerOnly?: boolean;
  newArrivalOnly?: boolean;
  bundleOnly?: boolean;
  attributeValue?: string;
  sort?: "featured" | "price_asc" | "price_desc" | "newest" | "name_asc";
  page?: number;
  pageSize?: number;
  includeUnpublished?: boolean;
}

export function getAvailableStock(
  inventories: { quantityOnHand: number; quantityReserved: number }[]
): number {
  return inventories.reduce(
    (sum, inv) => sum + Math.max(0, inv.quantityOnHand - inv.quantityReserved),
    0
  );
}

export const getNavigationCategories = cache(async () => {
  try {
    const categories = await db.category.findMany({
      where: { isArchived: false, isVisibleInNav: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { products: { where: { status: "PUBLISHED" } } } },
      },
    });

    if (categories.length === 0) {
      return getFallbackNavCategories();
    }

    const byParent = new Map<string | null, typeof categories>();
    for (const cat of categories) {
      const key = cat.parentId ?? null;
      const list = byParent.get(key) ?? [];
      list.push(cat);
      byParent.set(key, list);
    }

    return (byParent.get(null) ?? []).map((root) => ({
      ...root,
      children: byParent.get(root.id) ?? [],
    }));
  } catch {
    return getFallbackNavCategories();
  }
});

async function getCategoryAndDescendantIds(slug: string): Promise<string[]> {
  const target = await db.category.findUnique({
    where: { slug },
    select: { id: true, isArchived: true },
  });
  if (!target || target.isArchived) return [];

  const allCats = await db.category.findMany({
    where: { isArchived: false },
    select: { id: true, parentId: true },
  });

  const ids = new Set<string>([target.id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of allCats) {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        changed = true;
      }
    }
  }
  return Array.from(ids);
}

export async function queryProducts(opts: ProductQueryOptions = {}) {
  try {
    const page = Math.max(1, opts.page ?? 1);
    const pageSize = Math.min(48, Math.max(1, opts.pageSize ?? 12));

    const where: Prisma.ProductWhereInput = {};

    if (!opts.includeUnpublished) {
      where.status = ProductStatus.PUBLISHED;
    }

    if (opts.categorySlug) {
      const catIds = await getCategoryAndDescendantIds(opts.categorySlug);
      if (catIds.length === 0) {
        const dbHasAny = await db.product.count({ where: { status: ProductStatus.PUBLISHED } });
        if (dbHasAny === 0) {
          return queryFallbackProducts(opts);
        }
        return {
          items: [],
          total: 0,
          page,
          pageSize,
          totalPages: 0,
        };
      }
      where.categoryId = { in: catIds };
    }

    if (opts.search && opts.search.trim().length > 0) {
      const q = opts.search.trim().slice(0, 120);
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
        { shortDescription: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { category: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    if (opts.minPricePence !== undefined || opts.maxPricePence !== undefined) {
      where.pricePence = {
        ...(opts.minPricePence !== undefined ? { gte: opts.minPricePence } : {}),
        ...(opts.maxPricePence !== undefined ? { lte: opts.maxPricePence } : {}),
      };
    }

    if (opts.featuredOnly) where.isFeatured = true;
    if (opts.bestsellerOnly) where.isBestseller = true;
    if (opts.newArrivalOnly) where.isNewArrival = true;
    if (opts.bundleOnly) where.isBundle = true;

    if (opts.inStockOnly) {
      where.inventories = {
        some: {
          quantityOnHand: { gt: 0 },
        },
      };
    }

    if (opts.attributeValue && opts.attributeValue.trim().length > 0) {
      where.attributes = {
        some: {
          value: { contains: opts.attributeValue.trim(), mode: "insensitive" },
        },
      };
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
      { isFeatured: "desc" },
      { createdAt: "desc" },
    ];
    switch (opts.sort) {
      case "price_asc":
        orderBy = [{ pricePence: "asc" }];
        break;
      case "price_desc":
        orderBy = [{ pricePence: "desc" }];
        break;
      case "newest":
        orderBy = [{ createdAt: "desc" }];
        break;
      case "name_asc":
        orderBy = [{ name: "asc" }];
        break;
      default:
        break;
    }

    const [total, items] = await Promise.all([
      db.product.count({ where }),
      db.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
          variants: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            include: { inventory: true },
          },
          inventories: true,
        },
      }),
    ]);

    if (total === 0 && !opts.includeUnpublished) {
      const dbTotal = await db.product.count({
        where: { status: ProductStatus.PUBLISHED },
      });
      if (dbTotal === 0) {
        return queryFallbackProducts(opts);
      }
    }

    const enriched = items.map((p) => {
      const availableStock = getAvailableStock(p.inventories);
      return {
        ...p,
        availableStock,
      };
    });

    return {
      items: enriched,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  } catch {
    if (opts.includeUnpublished) {
      return {
        items: [],
        total: 0,
        page: Math.max(1, opts.page ?? 1),
        pageSize: Math.min(48, Math.max(1, opts.pageSize ?? 12)),
        totalPages: 0,
      };
    }
    return queryFallbackProducts(opts);
  }
}

export async function getProductBySlug(slug: string, includeUnpublished = false) {
  try {
    const product = await db.product.findUnique({
      where: { slug },
      include: {
        category: {
          include: {
            parent: { select: { id: true, name: true, slug: true } },
          },
        },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: { inventory: true },
        },
        attributes: { orderBy: { sortOrder: "asc" } },
        inventories: true,
        reviews: {
          where: { status: "APPROVED" },
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    });

    if (!product) {
      if (!includeUnpublished) {
        const dbCount = await db.product.count({
          where: { status: ProductStatus.PUBLISHED },
        });
        if (dbCount === 0) {
          return getFallbackProductBySlug(slug);
        }
      }
      return null;
    }

    if (
      !includeUnpublished &&
      product.status !== "PUBLISHED" &&
      product.status !== "DISCONTINUED"
    ) {
      return null;
    }

    const related = await db.product.findMany({
      where: {
        status: "PUBLISHED",
        categoryId: product.categoryId,
        id: { not: product.id },
      },
      take: 4,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        inventories: true,
      },
    });

    return {
      ...product,
      availableStock: getAvailableStock(product.inventories),
      related: related.map((r) => ({
        ...r,
        availableStock: getAvailableStock(r.inventories),
      })),
    };
  } catch {
    if (includeUnpublished) return null;
    return getFallbackProductBySlug(slug);
  }
}
