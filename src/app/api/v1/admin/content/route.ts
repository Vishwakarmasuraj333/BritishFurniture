import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { sanitizeSlug } from "@/lib/security";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET() {
  try {
    await requireStaffPermission(PERMISSIONS.CONTENT_READ);
    const [banners, pages, reviews] = await Promise.all([
      db.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }] }),
      db.cmsPage.findMany({ orderBy: { slug: "asc" } }),
      db.review.findMany({
        orderBy: { createdAt: "desc" },
        include: { product: { select: { name: true, slug: true } } },
        take: 50,
      }),
    ]);
    return apiOk({ banners, pages, reviews });
  } catch (err) {
    return apiError(err);
  }
}

const contentActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("banner"),
    id: z.string().optional(),
    placement: z.enum(["HERO", "ANNOUNCEMENT", "PROMO_SECTION"]).default("HERO"),
    title: z.string().trim().min(2).max(200),
    subtitle: z.string().trim().max(500).optional().or(z.literal("")),
    badgeText: z.string().trim().max(80).optional().or(z.literal("")),
    ctaText: z.string().trim().max(80).optional().or(z.literal("")),
    ctaHref: z.string().trim().max(300).optional().or(z.literal("")),
    imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
    sortOrder: z.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal("page"),
    id: z.string().optional(),
    slug: z.string().trim().min(2).max(120),
    title: z.string().trim().min(2).max(200),
    template: z.enum(["STANDARD", "SERVICE", "POLICY", "ABOUT"]).default("STANDARD"),
    excerpt: z.string().trim().max(500).optional().or(z.literal("")),
    body: z.string().trim().min(10).max(20000),
    status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
    seoTitle: z.string().trim().max(160).optional().or(z.literal("")),
    seoDescription: z.string().trim().max(320).optional().or(z.literal("")),
  }),
  z.object({
    kind: z.literal("review_moderate"),
    reviewId: z.string().min(1),
    status: z.enum(["APPROVED", "REJECTED"]),
  }),
]);

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const body = await req.json();
    const parsed = contentActionSchema.parse(body);

    if (parsed.kind === "review_moderate") {
      const actor = await requireStaffPermission(PERMISSIONS.REVIEWS_MODERATE);
      const review = await db.review.update({
        where: { id: parsed.reviewId },
        data: {
          status: parsed.status,
          moderatedById: actor.id,
          moderatedAt: new Date(),
        },
      });
      await recordAuditLog({
        actorId: actor.id,
        action: "REVIEW_MODERATED",
        entityType: "Review",
        entityId: review.id,
        afterData: { status: parsed.status },
      });
      revalidatePath("/products");
      return apiOk({ review });
    }

    const actor = await requireStaffPermission(PERMISSIONS.CONTENT_WRITE);

    if (parsed.kind === "banner") {
      const banner = parsed.id
        ? await db.banner.update({
            where: { id: parsed.id },
            data: {
              placement: parsed.placement,
              title: parsed.title,
              subtitle: parsed.subtitle || null,
              badgeText: parsed.badgeText || null,
              ctaText: parsed.ctaText || null,
              ctaHref: parsed.ctaHref || null,
              imageUrl: parsed.imageUrl || null,
              sortOrder: parsed.sortOrder,
              isActive: parsed.isActive,
            },
          })
        : await db.banner.create({
            data: {
              placement: parsed.placement,
              title: parsed.title,
              subtitle: parsed.subtitle || null,
              badgeText: parsed.badgeText || null,
              ctaText: parsed.ctaText || null,
              ctaHref: parsed.ctaHref || null,
              imageUrl: parsed.imageUrl || null,
              sortOrder: parsed.sortOrder,
              isActive: parsed.isActive,
            },
          });

      await recordAuditLog({
        actorId: actor.id,
        action: parsed.id ? "BANNER_UPDATED" : "BANNER_CREATED",
        entityType: "Banner",
        entityId: banner.id,
        afterData: { title: banner.title, isActive: banner.isActive },
      });

      revalidatePath("/");
      return apiOk({ banner }, parsed.id ? 200 : 201);
    }

    const cleanSlug = sanitizeSlug(parsed.slug);
    const page = await db.cmsPage.upsert({
      where: { slug: cleanSlug },
      create: {
        slug: cleanSlug,
        title: parsed.title,
        template: parsed.template,
        excerpt: parsed.excerpt || null,
        body: parsed.body,
        status: parsed.status,
        publishedAt: parsed.status === "PUBLISHED" ? new Date() : null,
        seoTitle: parsed.seoTitle || `${parsed.title} | British Furniture`,
        seoDescription: parsed.seoDescription || parsed.excerpt || null,
      },
      update: {
        title: parsed.title,
        template: parsed.template,
        excerpt: parsed.excerpt || null,
        body: parsed.body,
        status: parsed.status,
        publishedAt: parsed.status === "PUBLISHED" ? new Date() : undefined,
        seoTitle: parsed.seoTitle || `${parsed.title} | British Furniture`,
        seoDescription: parsed.seoDescription || parsed.excerpt || null,
      },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "CMS_PAGE_SAVED",
      entityType: "CmsPage",
      entityId: page.id,
      afterData: { slug: page.slug, status: page.status },
    });

    revalidatePath("/");
    revalidatePath(`/${cleanSlug}`);
    return apiOk({ page });
  } catch (err) {
    return apiError(err);
  }
}
