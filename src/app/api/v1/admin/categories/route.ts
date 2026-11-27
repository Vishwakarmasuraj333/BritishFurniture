import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { sanitizeSlug } from "@/lib/security";
import { adminCategorySchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET() {
  try {
    await requireStaffPermission(PERMISSIONS.CATEGORIES_READ);
    const categories = await db.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    return apiOk({ categories });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.CATEGORIES_WRITE);
    const parsed = adminCategorySchema.parse(await req.json());

    const slug = sanitizeSlug(parsed.slug || parsed.name);
    if (!slug) {
      throw new AppError(400, "INVALID_SLUG", "Category slug is required.");
    }
    const existing = await db.category.findUnique({ where: { slug } });
    if (existing) {
      throw new AppError(409, "DUPLICATE_SLUG", `Category slug "${slug}" already exists.`);
    }

    const created = await db.category.create({
      data: {
        name: parsed.name,
        slug,
        description: parsed.description || null,
        imageUrl: parsed.imageUrl || null,
        parentId: parsed.parentId || null,
        sortOrder: parsed.sortOrder,
        isVisibleInNav: parsed.isVisibleInNav,
        isFeatured: parsed.isFeatured,
        isArchived: parsed.isArchived,
        seoTitle: parsed.seoTitle || `${parsed.name} | British Furniture`,
        seoDescription: parsed.seoDescription || parsed.description || null,
      },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: created.id,
      afterData: { name: created.name, slug: created.slug },
    });

    revalidatePath("/");
    revalidatePath("/products");
    return apiOk({ category: created }, 201);
  } catch (err) {
    return apiError(err);
  }
}
