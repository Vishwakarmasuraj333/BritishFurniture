import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/api-response";
import { computeIncludedVatPence } from "@/lib/money";
import { generateOpaqueToken } from "@/lib/security";
import { summarizeCart, getOrCreateCart } from "./cart.service";
import { sendTransactionalEmail } from "./email.service";
import { recordAuditLog } from "./audit.service";

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["DISPATCHED", "CANCELLED", "REFUNDED"],
  DISPATCHED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = generateOpaqueToken(4).toUpperCase().slice(0, 6);
  return `BF-${datePart}-${randPart}`;
}

export interface CheckoutInput {
  userId: string | null;
  guestToken: string | null;
  customerName: string;
  email: string;
  phone: string;
  deliveryMethod: "standard" | "express" | "white_glove";
  shippingAddress: Record<string, unknown>;
  billingAddress: Record<string, unknown>;
  customerNotes?: string;
  idempotencyKey: string;
  simulateOutcome?: "success" | "failure" | "pending";
}

export async function createCheckoutOrder(input: CheckoutInput) {
  const existingOrder = await db.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { items: true, payments: true },
  });
  if (existingOrder) {
    return {
      order: existingOrder,
      payment: existingOrder.payments[0] ?? null,
      clientSecret: null,
      replayed: true,
    };
  }

  const cart = await getOrCreateCart({
    userId: input.userId,
    guestToken: input.guestToken,
  });

  if (cart.items.length === 0) {
    throw new AppError(400, "EMPTY_CART", "Your basket is empty.");
  }

  const summary = await summarizeCart(cart, {
    deliveryMethodId: input.deliveryMethod,
    customerEmail: input.email,
    userId: input.userId,
  });

  if (summary.hasStockIssue) {
    throw new AppError(
      409,
      "INSUFFICIENT_STOCK",
      "One or more items in your basket exceed current stock availability."
    );
  }

  const env = getEnv();
  const isDevSandbox =
    env.PAYMENT_PROVIDER !== "stripe" || !env.STRIPE_SECRET_KEY;

  // Step 1: Atomically reserve inventory and create pending order + payment record
  const created = await db.$transaction(async (tx) => {
    for (const item of summary.items) {
      const inv = item.variantId
        ? await tx.inventory.findUnique({ where: { variantId: item.variantId } })
        : await tx.inventory.findFirst({
            where: { productId: item.productId, variantId: null },
          });

      if (!inv) {
        throw new AppError(
          409,
          "INVENTORY_MISSING",
          `Inventory record unavailable for ${item.productName}.`
        );
      }

      // Atomic conditional stock reservation preventing overselling under concurrency
      const affected = await tx.$executeRaw`
        UPDATE "Inventory"
        SET "quantityReserved" = "quantityReserved" + ${item.quantity},
            "updatedAt" = NOW()
        WHERE "id" = ${inv.id}
          AND ("quantityOnHand" - "quantityReserved") >= ${item.quantity}
      `;

      if (affected === 0) {
        throw new AppError(
          409,
          "INSUFFICIENT_STOCK",
          `Insufficient stock for ${item.productName}. Please adjust quantity.`
        );
      }

      await tx.inventoryMovement.create({
        data: {
          inventoryId: inv.id,
          delta: -item.quantity,
          reason: "RESERVATION",
          referenceType: "CHECKOUT",
          referenceId: input.idempotencyKey,
          note: `Reserved ${item.quantity} unit(s) for checkout`,
          createdById: input.userId,
        },
      });
    }

    const orderNumber = generateOrderNumber();
    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: input.userId,
        guestEmail: input.email.toLowerCase(),
        customerName: input.customerName,
        customerPhone: input.phone,
        status: "PENDING_PAYMENT",
        paymentStatus: "PENDING",
        currency: "GBP",
        subtotalPence: summary.subtotalPence,
        discountPence: summary.discountPence,
        deliveryPence: summary.deliveryPence,
        taxPence: summary.taxPence,
        totalPence: summary.totalPence,
        couponCode: summary.coupon?.code ?? null,
        deliveryMethodName: summary.deliveryMethod.name,
        shippingAddress: input.shippingAddress as Prisma.InputJsonValue,
        billingAddress: input.billingAddress as Prisma.InputJsonValue,
        customerNotes: input.customerNotes,
        idempotencyKey: input.idempotencyKey,
        items: {
          create: summary.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            sku: item.sku,
            variantName: item.variantName,
            unitPricePence: item.unitPricePence,
            taxRateBps: item.taxRateBps,
            taxPence: computeIncludedVatPence(item.lineTotalPence, item.taxRateBps),
            quantity: item.quantity,
            lineTotalPence: item.lineTotalPence,
          })),
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: "PENDING_PAYMENT",
            note: "Order created; awaiting payment confirmation",
            changedById: input.userId,
          },
        },
      },
      include: { items: true },
    });

    if (summary.coupon) {
      await tx.coupon.update({
        where: { id: summary.coupon.id },
        data: { redemptionCount: { increment: 1 } },
      });
      await tx.couponRedemption.create({
        data: {
          couponId: summary.coupon.id,
          orderId: order.id,
          userId: input.userId,
          email: input.email.toLowerCase(),
          discountPence: summary.discountPence,
        },
      });
    }

    const providerIntentId = isDevSandbox
      ? `dev_pi_${generateOpaqueToken(12)}`
      : `pending_stripe_${order.id}`;

    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        provider: isDevSandbox ? "dev_sandbox" : "stripe",
        providerIntentId,
        status: "PENDING",
        amountPence: summary.totalPence,
        currency: "GBP",
        isTestTransaction: isDevSandbox,
        idempotencyKey: `${input.idempotencyKey}_pay`,
      },
    });

    return { order, payment };
  });

  // Step 2: Create Stripe PaymentIntent or process Dev Sandbox outcome
  if (!isDevSandbox && env.STRIPE_SECRET_KEY) {
    const stripe = new Stripe(env.STRIPE_SECRET_KEY);
    const intent = await stripe.paymentIntents.create(
      {
        amount: created.order.totalPence,
        currency: "gbp",
        receipt_email: input.email,
        metadata: {
          orderId: created.order.id,
          orderNumber: created.order.orderNumber,
        },
      },
      { idempotencyKey: input.idempotencyKey }
    );

    const updatedPayment = await db.payment.update({
      where: { id: created.payment.id },
      data: { providerIntentId: intent.id },
    });

    return {
      order: created.order,
      payment: updatedPayment,
      clientSecret: intent.client_secret,
      replayed: false,
    };
  }

  // Explicitly labelled Development Test Payment Adapter
  const outcome = input.simulateOutcome ?? "success";
  if (outcome === "success") {
    await processPaymentWebhookEvent({
      providerEventId: `dev_evt_${created.payment.providerIntentId}_succeeded`,
      providerIntentId: created.payment.providerIntentId,
      eventType: "payment_intent.succeeded",
      payload: { mode: "dev_sandbox", simulated: true },
      cartIdToClear: cart.id,
    });
  } else if (outcome === "failure") {
    await processPaymentWebhookEvent({
      providerEventId: `dev_evt_${created.payment.providerIntentId}_failed`,
      providerIntentId: created.payment.providerIntentId,
      eventType: "payment_intent.payment_failed",
      failureReason: "Simulated card decline in development test mode",
      payload: { mode: "dev_sandbox", simulated: true },
    });
  }

  const refreshedOrder = await db.order.findUniqueOrThrow({
    where: { id: created.order.id },
    include: { items: true, payments: true },
  });

  return {
    order: refreshedOrder,
    payment: refreshedOrder.payments[0] ?? created.payment,
    clientSecret: null,
    replayed: false,
  };
}

async function releaseOrderStockReservations(
  tx: Prisma.TransactionClient,
  items: Array<{ productId: string | null; variantId: string | null; quantity: number }>,
  orderNumber: string,
  note: string,
  actorId?: string | null
) {
  for (const item of items) {
    if (!item.productId) continue;
    const inv = item.variantId
      ? await tx.inventory.findUnique({ where: { variantId: item.variantId } })
      : await tx.inventory.findFirst({
          where: { productId: item.productId, variantId: null },
        });
    if (inv && inv.quantityReserved > 0) {
      const releaseQty = Math.min(inv.quantityReserved, item.quantity);
      await tx.inventory.update({
        where: { id: inv.id },
        data: { quantityReserved: { decrement: releaseQty } },
      });
      await tx.inventoryMovement.create({
        data: {
          inventoryId: inv.id,
          delta: releaseQty,
          reason: "RESERVATION_RELEASE",
          referenceType: "ORDER",
          referenceId: orderNumber,
          note,
          createdById: actorId ?? null,
        },
      });
    }
  }
}

export async function processPaymentWebhookEvent(params: {
  providerEventId: string;
  providerIntentId: string;
  eventType: "payment_intent.succeeded" | "payment_intent.payment_failed" | string;
  failureReason?: string;
  payload: unknown;
  cartIdToClear?: string;
}) {
  // Idempotent guard: check if providerEventId has already been processed
  const existingEvt = await db.paymentEvent.findUnique({
    where: { providerEventId: params.providerEventId },
  });
  if (existingEvt) {
    return { alreadyProcessed: true };
  }

  const payment = await db.payment.findUnique({
    where: { providerIntentId: params.providerIntentId },
    include: {
      order: { include: { items: true } },
    },
  });

  if (!payment) {
    // Still log event for observability
    await db.paymentEvent.create({
      data: {
        providerEventId: params.providerEventId,
        eventType: params.eventType,
        payload: params.payload as Prisma.InputJsonValue,
      },
    });
    return { alreadyProcessed: false, paymentFound: false };
  }

  await db.$transaction(async (tx) => {
    // Unique constraint protects against concurrent duplicate webhook delivery
    await tx.paymentEvent.create({
      data: {
        paymentId: payment.id,
        providerEventId: params.providerEventId,
        eventType: params.eventType,
        payload: params.payload as Prisma.InputJsonValue,
      },
    });

    if (params.eventType === "payment_intent.succeeded") {
      if (payment.status === "PAID") return;

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "PAID" },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: "PAID",
          status:
            payment.order.status === "PENDING_PAYMENT"
              ? "CONFIRMED"
              : payment.order.status,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          fromStatus: payment.order.status,
          toStatus: "CONFIRMED",
          note: payment.isTestTransaction
            ? "Development test payment confirmed (not a live financial charge)"
            : "Payment confirmed via provider webhook",
        },
      });

      // Convert reserved stock into actual stock deduction
      for (const item of payment.order.items) {
        if (!item.productId) continue;
        const inv = item.variantId
          ? await tx.inventory.findUnique({ where: { variantId: item.variantId } })
          : await tx.inventory.findFirst({
              where: { productId: item.productId, variantId: null },
            });
        if (inv) {
          await tx.inventory.update({
            where: { id: inv.id },
            data: {
              quantityOnHand: { decrement: item.quantity },
              quantityReserved: { decrement: Math.min(inv.quantityReserved, item.quantity) },
            },
          });
          await tx.inventoryMovement.create({
            data: {
              inventoryId: inv.id,
              delta: -item.quantity,
              reason: "SALE_DEDUCTION",
              referenceType: "ORDER",
              referenceId: payment.order.orderNumber,
              note: `Confirmed order ${payment.order.orderNumber}`,
            },
          });
        }
      }

      if (params.cartIdToClear) {
        await tx.cartItem.deleteMany({ where: { cartId: params.cartIdToClear } });
        await tx.cart.update({
          where: { id: params.cartIdToClear },
          data: { couponId: null },
        });
      }
    } else if (params.eventType === "payment_intent.payment_failed") {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          failureReason: params.failureReason ?? "Payment declined",
        },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: "FAILED" },
      });

      // Release reserved stock so item is not locked indefinitely
      await releaseOrderStockReservations(
        tx,
        payment.order.items,
        payment.order.orderNumber,
        `Released reservation after payment failure on ${payment.order.orderNumber}`
      );
    }
  });

  if (params.eventType === "payment_intent.succeeded") {
    await sendTransactionalEmail({
      to: payment.order.guestEmail,
      subject: `British Furniture — Order Confirmation ${payment.order.orderNumber}`,
      template: "order_confirmation",
      bodyText: [
        `Thank you for your order with British Furniture, ${payment.order.customerName}.`,
        `Order Number: ${payment.order.orderNumber}`,
        `Total Paid: £${(payment.order.totalPence / 100).toFixed(2)} GBP`,
        payment.isTestTransaction
          ? "[DEVELOPMENT TEST TRANSACTION — No real payment was charged]"
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
      metadata: { orderId: payment.order.id, orderNumber: payment.order.orderNumber },
    });
  }

  return { alreadyProcessed: false, paymentFound: true };
}

export async function retryOrderPayment(params: {
  orderId: string;
  userId?: string | null;
  guestEmail?: string | null;
  simulateOutcome?: "success" | "failure";
}) {
  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: { items: true, payments: true },
  });
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
  }
  if (
    params.userId &&
    order.userId &&
    order.userId !== params.userId
  ) {
    throw new AppError(403, "FORBIDDEN", "Access denied for this order.");
  }
  if (order.paymentStatus === "PAID") {
    throw new AppError(409, "ALREADY_PAID", "This order has already been paid.");
  }
  if (order.status === "CANCELLED" || order.status === "REFUNDED") {
    throw new AppError(400, "ORDER_CLOSED", "Closed orders cannot be retried.");
  }

  // Re-reserve stock atomically before retrying
  const env = getEnv();
  const isDevSandbox = env.PAYMENT_PROVIDER !== "stripe" || !env.STRIPE_SECRET_KEY;

  const newPayment = await db.$transaction(async (tx) => {
    for (const item of order.items) {
      if (!item.productId) continue;
      const inv = item.variantId
        ? await tx.inventory.findUnique({ where: { variantId: item.variantId } })
        : await tx.inventory.findFirst({
            where: { productId: item.productId, variantId: null },
          });
      if (!inv) {
        throw new AppError(409, "INSUFFICIENT_STOCK", `Stock unavailable for ${item.productName}.`);
      }
      const affected = await tx.$executeRaw`
        UPDATE "Inventory"
        SET "quantityReserved" = "quantityReserved" + ${item.quantity},
            "updatedAt" = NOW()
        WHERE "id" = ${inv.id}
          AND ("quantityOnHand" - "quantityReserved") >= ${item.quantity}
      `;
      if (affected === 0) {
        throw new AppError(409, "INSUFFICIENT_STOCK", `Insufficient stock to retry ${item.productName}.`);
      }
    }

    const intentId = `dev_pi_retry_${generateOpaqueToken(10)}`;
    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        provider: isDevSandbox ? "dev_sandbox" : "stripe",
        providerIntentId: intentId,
        status: "PENDING",
        amountPence: order.totalPence,
        currency: "GBP",
        isTestTransaction: isDevSandbox,
        idempotencyKey: `retry_${order.id}_${generateOpaqueToken(8)}`,
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: "PENDING" },
    });
    return payment;
  });

  if (isDevSandbox && (params.simulateOutcome ?? "success") === "success") {
    await processPaymentWebhookEvent({
      providerEventId: `dev_evt_${newPayment.providerIntentId}_succeeded`,
      providerIntentId: newPayment.providerIntentId,
      eventType: "payment_intent.succeeded",
      payload: { mode: "dev_sandbox", retry: true },
    });
  }

  return db.order.findUniqueOrThrow({
    where: { id: order.id },
    include: { items: true, payments: true },
  });
}

export async function transitionOrderStatus(params: {
  orderId: string;
  toStatus: OrderStatus;
  note?: string;
  actorId: string;
}) {
  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: { items: true },
  });
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
  }

  const allowed = ALLOWED_ORDER_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(params.toStatus)) {
    throw new AppError(
      400,
      "INVALID_STATUS_TRANSITION",
      `Cannot transition order from ${order.status} to ${params.toStatus}.`
    );
  }

  if (
    order.status === "PENDING_PAYMENT" &&
    params.toStatus === "CONFIRMED" &&
    order.paymentStatus !== "PAID"
  ) {
    throw new AppError(
      400,
      "PAYMENT_NOT_VERIFIED",
      "Cannot confirm an unpaid order without verified payment evidence."
    );
  }

  const updated = await db.$transaction(async (tx) => {
    const res = await tx.order.update({
      where: { id: order.id },
      data: { status: params.toStatus },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: params.toStatus,
        note: params.note,
        changedById: params.actorId,
      },
    });
    if (
      params.toStatus === "CANCELLED" &&
      (order.paymentStatus === "PENDING" || order.paymentStatus === "UNPAID")
    ) {
      await releaseOrderStockReservations(
        tx,
        order.items,
        order.orderNumber,
        `Released reservation on cancelled order ${order.orderNumber}`,
        params.actorId
      );
    }
    return res;
  });

  await recordAuditLog({
    actorId: params.actorId,
    action: "ORDER_STATUS_UPDATED",
    entityType: "Order",
    entityId: order.id,
    beforeData: { status: order.status },
    afterData: { status: params.toStatus, note: params.note },
  });

  return updated;
}

export async function cancelCustomerOrder(params: {
  orderId: string;
  userId: string;
  reason?: string;
}) {
  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: { items: true },
  });
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
  }
  if (order.userId !== params.userId) {
    throw new AppError(403, "FORBIDDEN", "Access denied for this order.");
  }
  if (order.status !== "PENDING_PAYMENT" && order.status !== "CONFIRMED") {
    throw new AppError(
      400,
      "CANNOT_CANCEL",
      "Orders already in processing or dispatched cannot be cancelled self-service."
    );
  }

  return db.$transaction(async (tx) => {
    const res = await tx.order.update({
      where: { id: order.id },
      data: { status: "CANCELLED" },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "CANCELLED",
        note: params.reason ?? "Cancelled by customer",
        changedById: params.userId,
      },
    });
    if (order.paymentStatus === "PENDING" || order.paymentStatus === "UNPAID") {
      await releaseOrderStockReservations(
        tx,
        order.items,
        order.orderNumber,
        `Customer cancelled unpaid order ${order.orderNumber}`,
        params.userId
      );
    }
    return res;
  });
}

export async function moderateReturnRequest(params: {
  returnRequestId: string;
  status: "APPROVED" | "REJECTED" | "RECEIVED" | "REFUNDED";
  adminNotes?: string;
  actorId: string;
}) {
  const existing = await db.returnRequest.findUnique({
    where: { id: params.returnRequestId },
  });
  if (!existing) {
    throw new AppError(404, "RETURN_NOT_FOUND", "Return request not found.");
  }

  const updated = await db.returnRequest.update({
    where: { id: existing.id },
    data: {
      status: params.status,
      ...(params.adminNotes !== undefined ? { adminNotes: params.adminNotes } : {}),
    },
  });

  await recordAuditLog({
    actorId: params.actorId,
    action: "RETURN_REQUEST_UPDATED",
    entityType: "ReturnRequest",
    entityId: updated.id,
    beforeData: { status: existing.status },
    afterData: { status: updated.status, adminNotes: updated.adminNotes },
  });

  return updated;
}

export async function processOrderRefund(params: {
  orderId: string;
  amountPence: number;
  reason: string;
  actorId: string;
}) {
  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      payments: { where: { status: "PAID" }, orderBy: { createdAt: "desc" } },
      refunds: true,
    },
  });
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
  }
  const paidPayment = order.payments[0];
  if (!paidPayment) {
    throw new AppError(
      400,
      "NO_PAID_PAYMENT",
      "Cannot process a refund because this order has no settled payment."
    );
  }

  const alreadyRefunded = order.refunds.reduce((s, r) => s + r.amountPence, 0);
  const remaining = paidPayment.amountPence - alreadyRefunded;
  if (params.amountPence <= 0 || params.amountPence > remaining) {
    throw new AppError(
      400,
      "INVALID_REFUND_AMOUNT",
      `Refund amount must be between £0.01 and £${(remaining / 100).toFixed(2)}.`
    );
  }

  const isFullRefund = alreadyRefunded + params.amountPence >= paidPayment.amountPence;

  const refund = await db.$transaction(async (tx) => {
    const createdRefund = await tx.refund.create({
      data: {
        orderId: order.id,
        paymentId: paidPayment.id,
        amountPence: params.amountPence,
        reason: params.reason,
        providerRefundId: paidPayment.isTestTransaction
          ? `dev_re_${generateOpaqueToken(8)}`
          : null,
        status: "SUCCEEDED",
        processedById: params.actorId,
      },
    });

    const nextPayStatus: PaymentStatus = isFullRefund
      ? "REFUNDED"
      : "PARTIALLY_REFUNDED";

    await tx.payment.update({
      where: { id: paidPayment.id },
      data: { status: nextPayStatus },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: nextPayStatus,
        ...(isFullRefund ? { status: "REFUNDED" } : {}),
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: isFullRefund ? "REFUNDED" : order.status,
        note: `Refund of £${(params.amountPence / 100).toFixed(2)}: ${params.reason}`,
        changedById: params.actorId,
      },
    });

    return createdRefund;
  });

  await recordAuditLog({
    actorId: params.actorId,
    action: "ORDER_REFUND_PROCESSED",
    entityType: "Order",
    entityId: order.id,
    afterData: {
      refundId: refund.id,
      amountPence: params.amountPence,
      reason: params.reason,
    },
  });

  return refund;
}
