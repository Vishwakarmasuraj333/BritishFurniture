import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { adminCategorySchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/server/services/audit.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.CATEGORIES_WRITE);
    const { id } = await context.params;
    const parsed = adminCategorySchema.partial().parse(await req.json());

    const existing = await db.category.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found.");
    }

    if (parsed.parentId === id) {
      throw new AppError(400, "CIRCULAR_PARENT", "A category cannot be its own parent.");
    }

    const updated = await db.category.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description || null } : {}),
        ...(parsed.imageUrl !== undefined ? { imageUrl: parsed.imageUrl || null } : {}),
        ...(parsed.parentId !== undefined ? { parentId: parsed.parentId } : {}),
        ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
        ...(parsed.isVisibleInNav !== undefined ? { isVisibleInNav: parsed.isVisibleInNav } : {}),
        ...(parsed.isFeatured !== undefined ? { isFeatured: parsed.isFeatured } : {}),
        ...(parsed.isArchived !== undefined ? { isArchived: parsed.isArchived } : {}),
      },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: id,
      afterData: { name: updated.name, isArchived: updated.isArchived },
    });

    revalidatePath("/");
    revalidatePath("/products");
    return apiOk({ category: updated });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.CATEGORIES_WRITE);
    const { id } = await context.params;

    const activeProducts = await db.product.count({
      where: { categoryId: id, status: { not: "ARCHIVED" } },
    });
    if (activeProducts > 0) {
      throw new AppError(
        409,
        "CATEGORY_HAS_PRODUCTS",
        `Cannot archive or delete category while ${activeProducts} active product(s) remain assigned. Reassign them first.`
      );
    }

    const archived = await db.category.update({
      where: { id },
      data: { isArchived: true, isVisibleInNav: false },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "CATEGORY_ARCHIVED",
      entityType: "Category",
      entityId: id,
    });

    revalidatePath("/");
    return apiOk({ category: archived });
  } catch (err) {
    return apiError(err);
  }
}
