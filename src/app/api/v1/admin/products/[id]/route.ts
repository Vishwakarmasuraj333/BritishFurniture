import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { sanitizeSlug } from "@/lib/security";
import { adminProductSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/server/services/audit.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.PRODUCTS_WRITE);
    const { id } = await context.params;

    const existing = await db.product.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    const parsed = adminProductSchema.partial().parse(await req.json());

    if (parsed.sku && parsed.sku !== existing.sku) {
      const dup = await db.product.findUnique({ where: { sku: parsed.sku } });
      if (dup) throw new AppError(409, "DUPLICATE_SKU", "SKU already exists.");
    }

    const nextSlug = parsed.slug ? sanitizeSlug(parsed.slug) : existing.slug;
    if (nextSlug !== existing.slug) {
      const dupSlug = await db.product.findUnique({ where: { slug: nextSlug } });
      if (dupSlug) throw new AppError(409, "DUPLICATE_SLUG", "Slug already exists.");
    }

    const nextPrice = parsed.pricePence ?? existing.pricePence;
    const nextCompare =
      parsed.compareAtPricePence !== undefined
        ? parsed.compareAtPricePence
        : existing.compareAtPricePence;

    if (nextCompare !== null && nextCompare !== undefined && nextCompare <= nextPrice) {
      throw new AppError(
        400,
        "INVALID_COMPARE_PRICE",
        "Compare-at price must exceed selling price."
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.product.update({
        where: { id },
        data: {
          ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          slug: nextSlug,
          ...(parsed.sku !== undefined ? { sku: parsed.sku } : {}),
          ...(parsed.categoryId !== undefined ? { categoryId: parsed.categoryId } : {}),
          ...(parsed.shortDescription !== undefined
            ? { shortDescription: parsed.shortDescription || null }
            : {}),
          ...(parsed.description !== undefined
            ? { description: parsed.description || null }
            : {}),
          ...(parsed.materialsAndCare !== undefined
            ? { materialsAndCare: parsed.materialsAndCare || null }
            : {}),
          ...(parsed.dimensions !== undefined
            ? { dimensions: parsed.dimensions || null }
            : {}),
          ...(parsed.leadTimeDays !== undefined
            ? { leadTimeDays: parsed.leadTimeDays }
            : {}),
          pricePence: nextPrice,
          compareAtPricePence: nextCompare,
          ...(parsed.status !== undefined
            ? {
                status: parsed.status,
                publishedAt:
                  parsed.status === "PUBLISHED" && !existing.publishedAt
                    ? new Date()
                    : existing.publishedAt,
              }
            : {}),
          ...(parsed.isFeatured !== undefined ? { isFeatured: parsed.isFeatured } : {}),
          ...(parsed.isBestseller !== undefined
            ? { isBestseller: parsed.isBestseller }
            : {}),
          ...(parsed.isNewArrival !== undefined
            ? { isNewArrival: parsed.isNewArrival }
            : {}),
          ...(parsed.isBundle !== undefined ? { isBundle: parsed.isBundle } : {}),
          ...(parsed.seoTitle !== undefined ? { seoTitle: parsed.seoTitle || null } : {}),
          ...(parsed.seoDescription !== undefined
            ? { seoDescription: parsed.seoDescription || null }
            : {}),
        },
      });

      if (parsed.images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (parsed.images.length > 0) {
          await tx.productImage.createMany({
            data: parsed.images.map((img, i) => ({
              productId: id,
              url: img.url,
              altText: img.altText,
              isPrimary: img.isPrimary ?? i === 0,
              sortOrder: img.sortOrder ?? i,
            })),
          });
        }
      }

      return res;
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: id,
      beforeData: { name: existing.name, pricePence: existing.pricePence, status: existing.status },
      afterData: { name: updated.name, pricePence: updated.pricePence, status: updated.status },
    });

    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath(`/products/${updated.slug}`);

    return apiOk({ product: updated });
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
    const actor = await requireStaffPermission(PERMISSIONS.PRODUCTS_WRITE);
    const { id } = await context.params;

    const existing = await db.product.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    // Archive safely rather than hard-deleting so historical order references remain intact
    const archived = await db.product.update({
      where: { id },
      data: { status: "ARCHIVED" },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "PRODUCT_ARCHIVED",
      entityType: "Product",
      entityId: id,
      beforeData: { status: existing.status },
      afterData: { status: "ARCHIVED" },
    });

    revalidatePath("/");
    revalidatePath("/products");

    return apiOk({ product: archived });
  } catch (err) {
    return apiError(err);
  }
}
