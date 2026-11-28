import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  apiError,
  apiOk,
  AppError,
  isDatabaseUnavailableError,
} from "@/lib/api-response";
import {
  GUEST_CART_COOKIE,
  getCurrentUser,
  getOptionalGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { updateCookieCartItem } from "@/lib/cookie-store-fallback";
import { resolveDatabaseUrls } from "@/lib/env";
import { cartUpdateItemSchema } from "@/lib/validation/schemas";
import {
  getOrCreateCart,
  resolveItemStockAndPrice,
  summarizeCart,
} from "@/server/services/cart.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let id = "";
  let parsed: { quantity: number } | null = null;
  try {
    await verifySameOriginRequest();
    id = (await context.params).id;
    parsed = cartUpdateItemSchema.parse(await req.json());

    if (!resolveDatabaseUrls().databaseUrl || id.startsWith("ci-")) {
      return apiOk({ cart: await updateCookieCartItem(id, parsed.quantity) });
    }

    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOptionalGuestToken(GUEST_CART_COOKIE);
    const cart = await getOrCreateCart({ userId: user?.id, guestToken });

    const target = cart.items.find((i) => i.id === id);
    if (!target) {
      throw new AppError(404, "CART_ITEM_NOT_FOUND", "Basket item not found.");
    }

    if (parsed.quantity === 0) {
      await db.cartItem.delete({ where: { id: target.id } });
    } else {
      const { availableStock } = resolveItemStockAndPrice(target);
      if (parsed.quantity > availableStock) {
        throw new AppError(
          409,
          "INSUFFICIENT_STOCK",
          `Only ${availableStock} unit(s) currently available in stock.`
        );
      }
      await db.cartItem.update({
        where: { id: target.id },
        data: { quantity: parsed.quantity },
      });
    }

    const refreshed = await getOrCreateCart({ userId: user?.id, guestToken });
    return apiOk({
      cart: await summarizeCart(refreshed, {
        customerEmail: user?.email,
        userId: user?.id,
      }),
    });
  } catch (err) {
    if (parsed && isDatabaseUnavailableError(err)) {
      try {
        return apiOk({ cart: await updateCookieCartItem(id, parsed.quantity) });
      } catch (fallbackErr) {
        return apiError(fallbackErr);
      }
    }
    return apiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let id = "";
  try {
    await verifySameOriginRequest();
    id = (await context.params).id;

    if (!resolveDatabaseUrls().databaseUrl || id.startsWith("ci-")) {
      return apiOk({ cart: await updateCookieCartItem(id, 0) });
    }

    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOptionalGuestToken(GUEST_CART_COOKIE);
    const cart = await getOrCreateCart({ userId: user?.id, guestToken });

    const target = cart.items.find((i) => i.id === id);
    if (!target) {
      throw new AppError(404, "CART_ITEM_NOT_FOUND", "Basket item not found.");
    }

    await db.cartItem.delete({ where: { id: target.id } });

    const refreshed = await getOrCreateCart({ userId: user?.id, guestToken });
    return apiOk({
      cart: await summarizeCart(refreshed, {
        customerEmail: user?.email,
        userId: user?.id,
      }),
    });
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      try {
        return apiOk({ cart: await updateCookieCartItem(id, 0) });
      } catch (fallbackErr) {
        return apiError(fallbackErr);
      }
    }
    return apiError(err);
  }
}
