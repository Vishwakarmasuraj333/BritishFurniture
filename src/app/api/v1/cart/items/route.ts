import { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api-response";
import {
  GUEST_CART_COOKIE,
  getCurrentUser,
  getOrCreateGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { cartAddItemSchema } from "@/lib/validation/schemas";
import {
  addItemToCart,
  getOrCreateCart,
  summarizeCart,
} from "@/server/services/cart.service";

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOrCreateGuestToken(GUEST_CART_COOKIE);

    const parsed = cartAddItemSchema.parse(await req.json());
    const cart = await getOrCreateCart({ userId: user?.id, guestToken });

    await addItemToCart({
      cartId: cart.id,
      productId: parsed.productId,
      variantId: parsed.variantId,
      quantity: parsed.quantity,
    });

    const refreshed = await getOrCreateCart({ userId: user?.id, guestToken });
    const summary = await summarizeCart(refreshed, {
      customerEmail: user?.email,
      userId: user?.id,
    });

    return apiOk({ cart: summary }, 201);
  } catch (err) {
    return apiError(err);
  }
}
