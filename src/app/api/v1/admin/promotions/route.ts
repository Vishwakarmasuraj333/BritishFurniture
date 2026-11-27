import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { adminCouponSchema } from "@/lib/validation/schemas";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET() {
  try {
    await requireStaffPermission(PERMISSIONS.PROMOTIONS_READ);
    const coupons = await db.coupon.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { redemptions: true } } },
    });
    return apiOk({ coupons });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.PROMOTIONS_WRITE);
    const parsed = adminCouponSchema.parse(await req.json());

    if (parsed.discountType === "PERCENTAGE" && parsed.value > 90) {
      throw new AppError(400, "DISCOUNT_TOO_HIGH", "Percentage discounts cannot exceed 90%.");
    }

    const existing = await db.coupon.findUnique({ where: { code: parsed.code } });
    if (existing) {
      throw new AppError(409, "DUPLICATE_COUPON", `Coupon code ${parsed.code} already exists.`);
    }

    const coupon = await db.coupon.create({
      data: {
        code: parsed.code,
        description: parsed.description || null,
        discountType: parsed.discountType,
        value: parsed.value,
        minOrderPence: parsed.minOrderPence,
        maxDiscountPence: parsed.maxDiscountPence ?? null,
        maxRedemptions: parsed.maxRedemptions ?? null,
        perCustomerLimit: parsed.perCustomerLimit ?? 1,
        startsAt: parsed.startsAt ? new Date(parsed.startsAt) : null,
        expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : null,
        isActive: parsed.isActive,
        isNewsletterPromo: parsed.isNewsletterPromo,
      },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      afterData: { code: coupon.code, value: coupon.value, type: coupon.discountType },
    });

    return apiOk({ coupon }, 201);
  } catch (err) {
    return apiError(err);
  }
}

const toggleCouponSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean(),
});

export async function PATCH(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.PROMOTIONS_WRITE);
    const parsed = toggleCouponSchema.parse(await req.json());

    const updated = await db.coupon.update({
      where: { id: parsed.id },
      data: { isActive: parsed.isActive },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "COUPON_UPDATED",
      entityType: "Coupon",
      entityId: updated.id,
      afterData: { isActive: updated.isActive },
    });

    return apiOk({ coupon: updated });
  } catch (err) {
    return apiError(err);
  }
}
