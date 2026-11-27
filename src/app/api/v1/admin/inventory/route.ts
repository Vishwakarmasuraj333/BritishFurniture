import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { inventoryAdjustmentSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET() {
  try {
    await requireStaffPermission(PERMISSIONS.INVENTORY_READ);

    const items = await db.inventory.findMany({
      orderBy: { quantityOnHand: "asc" },
      include: {
        product: { select: { id: true, name: true, slug: true, sku: true, status: true } },
        variant: { select: { id: true, name: true, sku: true } },
        movements: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: { createdBy: { select: { firstName: true, lastName: true } } },
        },
      },
    });

    return apiOk({
      inventory: items.map((inv) => ({
        ...inv,
        availableStock: Math.max(0, inv.quantityOnHand - inv.quantityReserved),
      })),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.INVENTORY_WRITE);
    const parsed = inventoryAdjustmentSchema.parse(await req.json());

    const updated = await db.$transaction(async (tx) => {
      const inv = await tx.inventory.findUnique({
        where: { id: parsed.inventoryId },
        include: { product: true },
      });
      if (!inv) {
        throw new AppError(404, "INVENTORY_NOT_FOUND", "Inventory record not found.");
      }

      const nextOnHand = inv.quantityOnHand + parsed.delta;
      if (nextOnHand < inv.quantityReserved) {
        throw new AppError(
          409,
          "BELOW_RESERVED_STOCK",
          `Cannot reduce stock below ${inv.quantityReserved} currently reserved unit(s).`
        );
      }

      const nextInv = await tx.inventory.update({
        where: { id: inv.id },
        data: {
          quantityOnHand: nextOnHand,
          ...(parsed.lowStockThreshold !== undefined
            ? { lowStockThreshold: parsed.lowStockThreshold }
            : {}),
        },
      });

      await tx.inventoryMovement.create({
        data: {
          inventoryId: inv.id,
          delta: parsed.delta,
          reason: parsed.reason,
          referenceType: "ADMIN_ADJUSTMENT",
          note: parsed.note,
          createdById: actor.id,
        },
      });

      return { prev: inv.quantityOnHand, nextInv, productSlug: inv.product.slug };
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "INVENTORY_ADJUSTED",
      entityType: "Inventory",
      entityId: parsed.inventoryId,
      beforeData: { quantityOnHand: updated.prev },
      afterData: { quantityOnHand: updated.nextInv.quantityOnHand, delta: parsed.delta, reason: parsed.reason },
    });

    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath(`/products/${updated.productSlug}`);

    return apiOk({ inventory: updated.nextInv });
  } catch (err) {
    return apiError(err);
  }
}
