import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const [categories, products, pages] = await Promise.all([
    db.category
      .findMany({ where: { isArchived: false }, select: { slug: true, updatedAt: true } })
      .catch(() => []),
    db.product
      .findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } })
      .catch(() => []),
    db.cmsPage
      .findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } })
      .catch(() => []),
  ]);

  return [
    { url: baseUrl, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/products`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/contact`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/services/install-calculator`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.6 },
    ...categories.map((c) => ({
      url: `${baseUrl}/categories/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((p) => ({
      url: `${baseUrl}/products/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...pages.map((pg) => ({
      url: `${baseUrl}/${pg.slug}`,
      lastModified: pg.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
