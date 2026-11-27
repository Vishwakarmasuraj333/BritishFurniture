import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk } from "@/lib/api-response";
import {
  GUEST_WISHLIST_COOKIE,
  getCurrentUser,
  getOptionalGuestToken,
  getOrCreateGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { getAvailableStock } from "@/server/services/catalogue.service";

const wishlistToggleSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).nullable().optional(),
});

async function getWishlist(userId?: string | null, guestToken?: string | null) {
  if (!userId && !guestToken) return null;
  return db.wishlist.findFirst({
    where: userId ? { userId } : { guestToken: guestToken! },
    include: {
      items: {
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            include: {
              images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
              category: { select: { name: true, slug: true } },
              inventories: true,
            },
          },
          variant: true,
        },
      },
    },
  });
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    const guestToken = user
      ? null
      : await getOptionalGuestToken(GUEST_WISHLIST_COOKIE);
    const wishlist = await getWishlist(user?.id, guestToken);

    const items = (wishlist?.items ?? []).map((i) => ({
      id: i.id,
      productId: i.productId,
      variantId: i.variantId,
      product: {
        ...i.product,
        availableStock: getAvailableStock(i.product.inventories),
      },
      variant: i.variant,
    }));

    return apiOk({ items, count: items.length });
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
      : await getOrCreateGuestToken(GUEST_WISHLIST_COOKIE);
    const parsed = wishlistToggleSchema.parse(await req.json());

    let wishlist = await getWishlist(user?.id, guestToken);
    if (!wishlist) {
      wishlist = await db.wishlist.create({
        data: user ? { userId: user.id } : { guestToken: guestToken! },
        include: { items: { include: { product: { include: { images: true, category: true, inventories: true } }, variant: true } } },
      });
    }

    const existing = await db.wishlistItem.findFirst({
      where: {
        wishlistId: wishlist.id,
        productId: parsed.productId,
        variantId: parsed.variantId ?? null,
      },
    });

    let action: "added" | "removed";
    if (existing) {
      await db.wishlistItem.delete({ where: { id: existing.id } });
      action = "removed";
    } else {
      await db.wishlistItem.create({
        data: {
          wishlistId: wishlist.id,
          productId: parsed.productId,
          variantId: parsed.variantId ?? null,
        },
      });
      action = "added";
    }

    const updated = await getWishlist(user?.id, guestToken);
    return apiOk({
      action,
      count: updated?.items.length ?? 0,
      productIds: (updated?.items ?? []).map((i) => i.productId),
    });
  } catch (err) {
    return apiError(err);
  }
}
