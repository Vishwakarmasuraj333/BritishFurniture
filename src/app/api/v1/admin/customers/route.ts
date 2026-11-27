import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(PERMISSIONS.CUSTOMERS_READ);
    const q = req.nextUrl.searchParams.get("q")?.trim();

    const customers = await db.user.findMany({
      where: {
        role: { code: "CUSTOMER" },
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: "insensitive" } },
                { firstName: { contains: q, mode: "insensitive" } },
                { lastName: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        companyName: true,
        status: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        _count: { select: { orders: true, addresses: true } },
        orders: {
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            paymentStatus: true,
            totalPence: true,
            createdAt: true,
          },
        },
      },
    });

    return apiOk({ customers });
  } catch (err) {
    return apiError(err);
  }
}

const patchCustomerSchema = z.object({
  customerId: z.string().min(1),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export async function PATCH(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.CUSTOMERS_WRITE);
    const parsed = patchCustomerSchema.parse(await req.json());

    const existing = await db.user.findUnique({
      where: { id: parsed.customerId },
      include: { role: true },
    });
    if (!existing || existing.role.code !== "CUSTOMER") {
      throw new AppError(404, "CUSTOMER_NOT_FOUND", "Customer account not found.");
    }

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.user.update({
        where: { id: existing.id },
        data: { status: parsed.status },
        select: { id: true, email: true, status: true },
      });
      if (parsed.status === "SUSPENDED") {
        await tx.session.updateMany({
          where: { userId: existing.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return res;
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "CUSTOMER_STATUS_UPDATED",
      entityType: "User",
      entityId: existing.id,
      beforeData: { status: existing.status },
      afterData: { status: parsed.status },
    });

    return apiOk({ customer: updated });
  } catch (err) {
    return apiError(err);
  }
}
