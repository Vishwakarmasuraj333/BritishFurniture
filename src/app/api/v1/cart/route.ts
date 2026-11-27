import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import {
  GUEST_CART_COOKIE,
  getCurrentUser,
  getOptionalGuestToken,
  getOrCreateGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { applyCouponSchema } from "@/lib/validation/schemas";
import {
  getOrCreateCart,
  summarizeCart,
  validateCouponForItems,
} from "@/server/services/cart.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOptionalGuestToken(GUEST_CART_COOKIE);

    if (!user && !guestToken) {
      return apiOk({
        cart: {
          cartId: null,
          items: [],
          itemCount: 0,
          subtotalPence: 0,
          discountPence: 0,
          deliveryPence: 0,
          taxPence: 0,
          totalPence: 0,
          coupon: null,
          couponError: null,
          deliveryMethod: {
            id: "standard",
            name: "Standard UK Mainland Delivery",
            pricePence: 0,
            estimatedDays: "3–5 working days",
          },
          freeDeliveryRemainingPence: 25000,
          hasStockIssue: false,
        },
      });
    }

    const cart = await getOrCreateCart({ userId: user?.id, guestToken });
    const deliveryParam = req.nextUrl.searchParams.get("delivery") as
      | "standard"
      | "express"
      | "white_glove"
      | null;
    const summary = await summarizeCart(cart, {
      deliveryMethodId: deliveryParam ?? "standard",
      customerEmail: user?.email,
      userId: user?.id,
    });

    return apiOk({ cart: summary });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOrCreateGuestToken(GUEST_CART_COOKIE);
    const cart = await getOrCreateCart({ userId: user?.id, guestToken });

    const body = await req.json();
    if (body?.action === "remove_coupon") {
      await db.cart.update({
        where: { id: cart.id },
        data: { couponId: null },
      });
      const updated = await getOrCreateCart({ userId: user?.id, guestToken });
      return apiOk({ cart: await summarizeCart(updated, { userId: user?.id }) });
    }

    const parsed = applyCouponSchema.parse(body);
    const currentSummary = await summarizeCart(cart, { userId: user?.id });
    if (currentSummary.items.length === 0) {
      throw new AppError(400, "EMPTY_CART", "Add items to your basket before applying a code.");
    }

    const check = await validateCouponForItems({
      couponCode: parsed.code,
      items: currentSummary.items,
      subtotalPence: currentSummary.subtotalPence,
      customerEmail: user?.email,
      userId: user?.id,
    });

    if (!check.valid) {
      throw new AppError(400, "INVALID_COUPON", check.error);
    }

    await db.cart.update({
      where: { id: cart.id },
      data: { couponId: check.coupon.id },
    });

    const updated = await getOrCreateCart({ userId: user?.id, guestToken });
    return apiOk({
      cart: await summarizeCart(updated, {
        customerEmail: user?.email,
        userId: user?.id,
      }),
    });
  } catch (err) {
    return apiError(err);
  }
}
