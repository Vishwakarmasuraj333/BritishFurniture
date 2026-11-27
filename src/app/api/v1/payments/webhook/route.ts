import { NextRequest } from "next/server";
import Stripe from "stripe";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { verifyHmacSignature } from "@/lib/security";
import { processPaymentWebhookEvent } from "@/server/services/order.service";

export async function POST(req: NextRequest) {
  try {
    const env = getEnv();
    const rawBody = await req.text();

    if (env.PAYMENT_PROVIDER === "stripe") {
      if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
        throw new AppError(
          503,
          "WEBHOOK_NOT_CONFIGURED",
          "Stripe webhook secret is not configured."
        );
      }
      const sig = req.headers.get("stripe-signature");
      if (!sig) {
        throw new AppError(400, "MISSING_SIGNATURE", "Missing Stripe signature header.");
      }
      const stripe = new Stripe(env.STRIPE_SECRET_KEY);
      const event = stripe.webhooks.constructEvent(
        rawBody,
        sig,
        env.STRIPE_WEBHOOK_SECRET
      );
      const obj = event.data.object as { id?: string; last_payment_error?: { message?: string } };
      if (!obj.id) {
        return apiOk({ ignored: true });
      }
      const result = await processPaymentWebhookEvent({
        providerEventId: event.id,
        providerIntentId: obj.id,
        eventType: event.type,
        failureReason: obj.last_payment_error?.message,
        payload: event,
      });
      return apiOk({ received: true, ...result });
    }

    // Development / Sandbox signed webhook handler
    const devSig = req.headers.get("x-bf-dev-signature");
    if (env.NODE_ENV === "production" && !devSig) {
      throw new AppError(
        401,
        "MISSING_SIGNATURE",
        "Signed x-bf-dev-signature header is required."
      );
    }
    if (devSig && !verifyHmacSignature(rawBody, devSig, env.AUTH_SECRET)) {
      throw new AppError(401, "INVALID_SIGNATURE", "Invalid webhook signature.");
    }

    const payload = JSON.parse(rawBody) as {
      eventId?: string;
      paymentIntentId?: string;
      eventType?: string;
      failureReason?: string;
    };

    if (!payload.eventId || !payload.paymentIntentId || !payload.eventType) {
      throw new AppError(400, "INVALID_WEBHOOK_PAYLOAD", "Missing eventId, paymentIntentId, or eventType.");
    }

    const result = await processPaymentWebhookEvent({
      providerEventId: payload.eventId,
      providerIntentId: payload.paymentIntentId,
      eventType: payload.eventType,
      failureReason: payload.failureReason,
      payload,
    });

    return apiOk({ received: true, ...result });
  } catch (err) {
    return apiError(err);
  }
}
