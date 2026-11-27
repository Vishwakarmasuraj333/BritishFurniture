import { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api-response";
import {
  GUEST_CART_COOKIE,
  getCurrentUser,
  getOptionalGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { checkoutSchema } from "@/lib/validation/schemas";
import { createCheckoutOrder } from "@/server/services/order.service";

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOptionalGuestToken(GUEST_CART_COOKIE);

    const parsed = checkoutSchema.parse(await req.json());
    const billingAddress = parsed.billingSameAsShipping
      ? parsed.shippingAddress
      : parsed.billingAddress ?? parsed.shippingAddress;

    const result = await createCheckoutOrder({
      userId: user?.id ?? null,
      guestToken,
      customerName: parsed.customerName,
      email: parsed.email,
      phone: parsed.phone,
      deliveryMethod: parsed.deliveryMethod,
      shippingAddress: parsed.shippingAddress,
      billingAddress,
      customerNotes: parsed.customerNotes,
      idempotencyKey: parsed.idempotencyKey,
      simulateOutcome: parsed.simulateOutcome,
    });

    return apiOk(
      {
        order: result.order,
        payment: result.payment,
        clientSecret: result.clientSecret,
        replayed: result.replayed,
      },
      result.replayed ? 200 : 201
    );
  } catch (err) {
    return apiError(err);
  }
}
