import { describe, expect, it, vi, beforeEach } from "vitest";
import { getFallbackCmsPageBySlug } from "@/lib/catalog-fallback";

const mockFindUnique = vi.fn();
const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

vi.mock("@/lib/db", () => ({
  db: {
    cmsPage: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

vi.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
}));

import CmsContentPage, { generateMetadata } from "@/app/(storefront)/[slug]/page";

describe("CMS Storefront Pages", () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
    mockNotFound.mockClear();
  });

  it("provides fallback content for every canonical navigation and footer CMS slug", () => {
    const expectedSlugs = [
      "about",
      "services",
      "delivery",
      "shipping",
      "returns",
      "privacy-policy",
      "terms",
      "faqs",
    ];

    for (const slug of expectedSlugs) {
      const page = getFallbackCmsPageBySlug(slug);
      expect(page, `Expected fallback CMS page for /${slug}`).not.toBeNull();
      expect(page?.slug).toBe(slug);
      expect(page?.title.length).toBeGreaterThan(0);
      expect(page?.body.length).toBeGreaterThan(0);
    }
  });

  it("falls back to canonical CMS page when slug is not in database", async () => {
    mockFindUnique.mockResolvedValue(null);

    const meta = await generateMetadata({
      params: Promise.resolve({ slug: "delivery" }),
    });
    expect(meta.title).toContain("Delivery & Warranty");

    const element = await CmsContentPage({
      params: Promise.resolve({ slug: "delivery" }),
    });
    expect(element).toBeTruthy();
    expect(mockNotFound).not.toHaveBeenCalled();
  });

  it("returns 404 when a CMS page exists in DB with DRAFT status or slug is unknown", async () => {
    mockFindUnique.mockResolvedValue({
      slug: "about",
      title: "About",
      template: "ABOUT",
      excerpt: "",
      body: "Draft body",
      status: "DRAFT",
      seoTitle: null,
      seoDescription: null,
    });

    await expect(
      CmsContentPage({ params: Promise.resolve({ slug: "about" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    mockFindUnique.mockResolvedValue(null);
    await expect(
      CmsContentPage({ params: Promise.resolve({ slug: "does-not-exist" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
