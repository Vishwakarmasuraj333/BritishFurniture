import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import {
  moderateReturnRequest,
  processOrderRefund,
  transitionOrderStatus,
} from "@/server/services/order.service";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET(req: NextRequest) {
  try {
    await requireStaffPermission(PERMISSIONS.ORDERS_READ);
    const q = req.nextUrl.searchParams.get("q")?.trim();
    const status = req.nextUrl.searchParams.get("status");

    const orders = await db.order.findMany({
      where: {
        ...(status && status !== "ALL" ? { status: status as never } : {}),
        ...(q
          ? {
              OR: [
                { orderNumber: { contains: q, mode: "insensitive" } },
                { guestEmail: { contains: q, mode: "insensitive" } },
                { customerName: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        payments: true,
        shipments: true,
        refunds: true,
        returnRequests: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    return apiOk({ orders });
  } catch (err) {
    return apiError(err);
  }
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("transition"),
    orderId: z.string().min(1),
    toStatus: z.enum([
      "CONFIRMED",
      "PROCESSING",
      "DISPATCHED",
      "DELIVERED",
      "CANCELLED",
      "REFUNDED",
    ]),
    note: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("add_shipment"),
    orderId: z.string().min(1),
    carrier: z.string().trim().min(2).max(100),
    trackingNumber: z.string().trim().min(2).max(120),
    trackingUrl: z.string().trim().url().optional().or(z.literal("")),
    notes: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("refund"),
    orderId: z.string().min(1),
    amountPence: z.number().int().min(1),
    reason: z.string().trim().min(3).max(300),
  }),
  z.object({
    action: z.literal("moderate_return"),
    returnRequestId: z.string().min(1),
    status: z.enum(["APPROVED", "REJECTED", "RECEIVED", "REFUNDED"]),
    adminNotes: z.string().trim().max(500).optional(),
  }),
]);

export async function PATCH(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const body = await req.json();
    const parsed = patchSchema.parse(body);

    if (parsed.action === "refund") {
      const actor = await requireStaffPermission(PERMISSIONS.ORDERS_REFUND);
      const refund = await processOrderRefund({
        orderId: parsed.orderId,
        amountPence: parsed.amountPence,
        reason: parsed.reason,
        actorId: actor.id,
      });
      return apiOk({ refund });
    }

    const actor = await requireStaffPermission(PERMISSIONS.ORDERS_WRITE);

    if (parsed.action === "moderate_return") {
      const returnRequest = await moderateReturnRequest({
        returnRequestId: parsed.returnRequestId,
        status: parsed.status,
        adminNotes: parsed.adminNotes,
        actorId: actor.id,
      });
      return apiOk({ returnRequest });
    }

    if (parsed.action === "transition") {
      const order = await transitionOrderStatus({
        orderId: parsed.orderId,
        toStatus: parsed.toStatus,
        note: parsed.note,
        actorId: actor.id,
      });
      return apiOk({ order });
    }

    const order = await db.order.findUnique({ where: { id: parsed.orderId } });
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
    }

    const shipment = await db.shipment.create({
      data: {
        orderId: order.id,
        carrier: parsed.carrier,
        trackingNumber: parsed.trackingNumber,
        trackingUrl: parsed.trackingUrl || null,
        notes: parsed.notes || null,
      },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "SHIPMENT_RECORDED",
      entityType: "Order",
      entityId: order.id,
      afterData: { carrier: parsed.carrier, trackingNumber: parsed.trackingNumber },
    });

    return apiOk({ shipment }, 201);
  } catch (err) {
    return apiError(err);
  }
}
