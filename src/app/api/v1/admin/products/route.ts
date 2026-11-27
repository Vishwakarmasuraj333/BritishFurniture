import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { sanitizeSlug } from "@/lib/security";
import { adminProductSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/server/services/audit.service";
import { getAvailableStock } from "@/server/services/catalogue.service";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(PERMISSIONS.PRODUCTS_READ);
    const q = req.nextUrl.searchParams.get("q")?.trim();
    const status = req.nextUrl.searchParams.get("status");

    const products = await db.product.findMany({
      where: {
        ...(status && status !== "ALL" ? { status: status as never } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { sku: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
        inventories: true,
        variants: true,
      },
    });

    return apiOk({
      products: products.map((p) => ({
        ...p,
        availableStock: getAvailableStock(p.inventories),
      })),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.PRODUCTS_WRITE);
    const parsed = adminProductSchema.parse(await req.json());

    const slug = sanitizeSlug(parsed.slug || parsed.name);
    if (!slug) {
      throw new AppError(400, "INVALID_SLUG", "Product slug could not be generated.");
    }

    const [dupSku, dupSlug, cat] = await Promise.all([
      db.product.findUnique({ where: { sku: parsed.sku } }),
      db.product.findUnique({ where: { slug } }),
      db.category.findUnique({ where: { id: parsed.categoryId } }),
    ]);

    if (dupSku) {
      throw new AppError(409, "DUPLICATE_SKU", `SKU "${parsed.sku}" is already in use.`);
    }
    if (dupSlug) {
      throw new AppError(409, "DUPLICATE_SLUG", `Slug "${slug}" is already in use.`);
    }
    if (!cat || cat.isArchived) {
      throw new AppError(400, "INVALID_CATEGORY", "Selected category does not exist or is archived.");
    }
    if (
      parsed.compareAtPricePence !== undefined &&
      parsed.compareAtPricePence !== null &&
      parsed.compareAtPricePence <= parsed.pricePence
    ) {
      throw new AppError(
        400,
        "INVALID_COMPARE_PRICE",
        "Compare-at price must be strictly higher than the current selling price."
      );
    }

    const created = await db.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: parsed.name,
          slug,
          sku: parsed.sku,
          categoryId: parsed.categoryId,
          shortDescription: parsed.shortDescription || null,
          description: parsed.description || null,
          materialsAndCare: parsed.materialsAndCare || null,
          dimensions: parsed.dimensions || null,
          leadTimeDays: parsed.leadTimeDays,
          pricePence: parsed.pricePence,
          compareAtPricePence: parsed.compareAtPricePence ?? null,
          taxRateBps: parsed.taxRateBps,
          status: parsed.status,
          publishedAt: parsed.status === "PUBLISHED" ? new Date() : null,
          isFeatured: parsed.isFeatured,
          isBestseller: parsed.isBestseller,
          isNewArrival: parsed.isNewArrival,
          isBundle: parsed.isBundle,
          seoTitle: parsed.seoTitle || `${parsed.name} | British Furniture`,
          seoDescription: parsed.seoDescription || parsed.shortDescription || null,
          images: parsed.images?.length
            ? {
                create: parsed.images.map((img, i) => ({
                  url: img.url,
                  altText: img.altText,
                  isPrimary: img.isPrimary ?? i === 0,
                  sortOrder: img.sortOrder ?? i,
                })),
              }
            : undefined,
          attributes: parsed.attributes?.length
            ? {
                create: parsed.attributes.map((a, i) => ({
                  name: a.name,
                  value: a.value,
                  sortOrder: i,
                })),
              }
            : undefined,
        },
      });

      const initialQty = parsed.initialStock ?? 0;
      await tx.inventory.create({
        data: {
          productId: product.id,
          variantId: null,
          quantityOnHand: initialQty,
          lowStockThreshold: parsed.lowStockThreshold ?? 5,
          ...(initialQty > 0
            ? {
                movements: {
                  create: {
                    delta: initialQty,
                    reason: "INITIAL_STOCK",
                    note: "Created with product",
                    createdById: actor.id,
                  },
                },
              }
            : {}),
        },
      });

      return product;
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: created.id,
      afterData: { sku: created.sku, name: created.name, status: created.status },
    });

    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath(`/categories/${cat.slug}`);

    return apiOk({ product: created }, 201);
  } catch (err) {
    return apiError(err);
  }
}
