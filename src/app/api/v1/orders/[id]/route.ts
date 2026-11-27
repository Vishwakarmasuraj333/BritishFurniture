import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { getCurrentUser, verifySameOriginRequest } from "@/lib/auth";
import {
  cancelCustomerOrder,
  retryOrderPayment,
} from "@/server/services/order.service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    const guestEmail = req.nextUrl.searchParams.get("email")?.trim().toLowerCase();

    const order = await db.order.findFirst({
      where: { OR: [{ id }, { orderNumber: id }] },
      include: {
        items: true,
        shipments: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
        returnRequests: true,
        refunds: true,
        payments: {
          select: {
            id: true,
            provider: true,
            status: true,
            amountPence: true,
            isTestTransaction: true,
            failureReason: true,
            createdAt: true,
          },
        },
      },
    });

    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
    }

    const ownsViaUser = Boolean(user && order.userId === user.id);
    const ownsViaEmail = Boolean(guestEmail && order.guestEmail === guestEmail);

    if (!ownsViaUser && !ownsViaEmail) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this order.");
    }

    return apiOk({ order });
  } catch (err) {
    return apiError(err);
  }
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("retry_payment"),
    simulateOutcome: z.enum(["success", "failure"]).optional(),
    email: z.string().email().optional(),
  }),
  z.object({
    action: z.literal("cancel"),
    reason: z.string().trim().min(3).max(300).optional(),
  }),
  z.object({
    action: z.literal("request_return"),
    reason: z.string().trim().min(5).max(500),
  }),
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifySameOriginRequest();
    const { id } = await context.params;
    const user = await getCurrentUser();
    const parsed = actionSchema.parse(await req.json());

    const order = await db.order.findFirst({
      where: { OR: [{ id }, { orderNumber: id }] },
      include: { items: true },
    });
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
    }

    if (parsed.action === "retry_payment") {
      if (user && order.userId && order.userId !== user.id) {
        throw new AppError(403, "FORBIDDEN", "Access denied.");
      }
      if (!user && (!parsed.email || parsed.email.toLowerCase() !== order.guestEmail)) {
        throw new AppError(403, "FORBIDDEN", "Verify your order email to retry payment.");
      }
      const updated = await retryOrderPayment({
        orderId: order.id,
        userId: user?.id,
        guestEmail: parsed.email,
        simulateOutcome: parsed.simulateOutcome,
      });
      return apiOk({ order: updated });
    }

    if (!user || order.userId !== user.id) {
      throw new AppError(401, "UNAUTHORIZED", "Sign in as the order owner.");
    }

    if (parsed.action === "cancel") {
      const cancelled = await cancelCustomerOrder({
        orderId: order.id,
        userId: user.id,
        reason: parsed.reason,
      });
      return apiOk({ order: cancelled });
    }

    if (order.status !== "DELIVERED") {
      throw new AppError(
        400,
        "RETURN_NOT_ELIGIBLE",
        "Returns can only be requested once an order has been delivered."
      );
    }

    const existingReturn = await db.returnRequest.findFirst({
      where: {
        orderId: order.id,
        status: { in: ["REQUESTED", "APPROVED", "RECEIVED"] },
      },
    });
    if (existingReturn) {
      throw new AppError(
        409,
        "RETURN_ALREADY_REQUESTED",
        "An active return request is already open for this order."
      );
    }

    const ret = await db.returnRequest.create({
      data: {
        orderId: order.id,
        userId: user.id,
        email: user.email,
        reason: parsed.reason,
        status: "REQUESTED",
      },
    });
    return apiOk({ returnRequest: ret }, 201);
  } catch (err) {
    return apiError(err);
  }
}
