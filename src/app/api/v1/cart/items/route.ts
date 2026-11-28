import { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  isDatabaseUnavailableError,
} from "@/lib/api-response";
import {
  GUEST_CART_COOKIE,
  getCurrentUser,
  getOrCreateGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { addCookieCartItem } from "@/lib/cookie-store-fallback";
import { resolveDatabaseUrls } from "@/lib/env";
import { cartAddItemSchema } from "@/lib/validation/schemas";
import {
  addItemToCart,
  getOrCreateCart,
  summarizeCart,
} from "@/server/services/cart.service";

export async function POST(req: NextRequest) {
  let parsed: { productId: string; variantId?: string | null; quantity: number } | null =
    null;
  try {
    await verifySameOriginRequest();
    parsed = cartAddItemSchema.parse(await req.json());

    if (!resolveDatabaseUrls().databaseUrl || parsed.productId.startsWith("fallback-")) {
      const summary = await addCookieCartItem(parsed);
      return apiOk({ cart: summary }, 201);
    }

    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOrCreateGuestToken(GUEST_CART_COOKIE);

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
    if (parsed && isDatabaseUnavailableError(err)) {
      try {
        const summary = await addCookieCartItem(parsed);
        return apiOk({ cart: summary }, 201);
      } catch (fallbackErr) {
        return apiError(fallbackErr);
      }
    }
    return apiError(err);
  }
}
