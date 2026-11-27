import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api-response";
import { computeDiscountPence, computeIncludedVatPence } from "@/lib/money";
import { getStoreConfig } from "./settings.service";

const cartInclude = {
  coupon: true,
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      product: {
        include: {
          images: { orderBy: [{ isPrimary: "desc" as const }, { sortOrder: "asc" as const }], take: 1 },
          category: { select: { id: true, name: true, slug: true } },
          inventories: true,
        },
      },
      variant: {
        include: {
          inventory: true,
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

export type HydratedCart = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

export interface ComputedCartSummary {
  cartId: string;
  items: Array<{
    id: string;
    productId: string;
    productSlug: string;
    productName: string;
    sku: string;
    variantId: string | null;
    variantName: string | null;
    imageUrl: string | null;
    categoryId: string;
    unitPricePence: number;
    compareAtPricePence: number | null;
    taxRateBps: number;
    quantity: number;
    lineTotalPence: number;
    availableStock: number;
    inStock: boolean;
  }>;
  itemCount: number;
  subtotalPence: number;
  discountPence: number;
  deliveryPence: number;
  taxPence: number;
  totalPence: number;
  coupon: {
    id: string;
    code: string;
    description: string | null;
    discountType: "PERCENTAGE" | "FIXED_AMOUNT";
    value: number;
  } | null;
  couponError: string | null;
  deliveryMethod: {
    id: "standard" | "express" | "white_glove";
    name: string;
    pricePence: number;
    estimatedDays: string;
  };
  freeDeliveryRemainingPence: number;
  hasStockIssue: boolean;
}

export async function getOrCreateCart(params: {
  userId?: string | null;
  guestToken?: string | null;
}): Promise<HydratedCart> {
  if (params.userId) {
    const existing = await db.cart.findFirst({
      where: { userId: params.userId },
      include: cartInclude,
    });
    if (existing) return existing;
    return db.cart.create({
      data: { userId: params.userId },
      include: cartInclude,
    });
  }

  if (params.guestToken) {
    const existing = await db.cart.findUnique({
      where: { guestToken: params.guestToken },
      include: cartInclude,
    });
    if (existing) return existing;
    return db.cart.create({
      data: { guestToken: params.guestToken },
      include: cartInclude,
    });
  }

  throw new AppError(400, "CART_CONTEXT_MISSING", "Unable to resolve cart session.");
}

export async function mergeGuestCartIntoUserCart(
  userId: string,
  guestToken: string | null
) {
  if (!guestToken) return;
  const guestCart = await db.cart.findUnique({
    where: { guestToken },
    include: { items: true },
  });
  if (!guestCart) return;

  const userCart = await getOrCreateCart({ userId });

  await db.$transaction(async (tx) => {
    for (const gItem of guestCart.items) {
      const existing = await tx.cartItem.findFirst({
        where: {
          cartId: userCart.id,
          productId: gItem.productId,
          variantId: gItem.variantId,
        },
      });
      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: Math.min(100, existing.quantity + gItem.quantity) },
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId: userCart.id,
            productId: gItem.productId,
            variantId: gItem.variantId,
            quantity: gItem.quantity,
          },
        });
      }
    }
    if (guestCart.couponId && !userCart.couponId) {
      await tx.cart.update({
        where: { id: userCart.id },
        data: { couponId: guestCart.couponId },
      });
    }
    await tx.cart.delete({ where: { id: guestCart.id } });
  });
}

export function resolveItemStockAndPrice(item: HydratedCart["items"][number]) {
  const unitPricePence = item.variant
    ? item.variant.pricePence
    : item.product.pricePence;
  const compareAtPricePence = item.variant
    ? item.variant.compareAtPricePence
    : item.product.compareAtPricePence;
  const sku = item.variant ? item.variant.sku : item.product.sku;
  const variantName = item.variant ? item.variant.name : null;

  let availableStock = 0;
  if (item.variant?.inventory) {
    availableStock = Math.max(
      0,
      item.variant.inventory.quantityOnHand -
        item.variant.inventory.quantityReserved
    );
  } else {
    const baseInv = item.product.inventories.find((i) => i.variantId === null);
    if (baseInv) {
      availableStock = Math.max(
        0,
        baseInv.quantityOnHand - baseInv.quantityReserved
      );
    } else {
      availableStock = item.product.inventories.reduce(
        (s, i) => s + Math.max(0, i.quantityOnHand - i.quantityReserved),
        0
      );
    }
  }

  const isPublished =
    item.product.status === "PUBLISHED" &&
    (!item.variant || item.variant.isActive);

  return {
    unitPricePence,
    compareAtPricePence,
    sku,
    variantName,
    availableStock: isPublished ? availableStock : 0,
  };
}

export async function validateCouponForItems(params: {
  couponCode: string;
  items: Array<{
    productId: string;
    categoryId: string;
    lineTotalPence: number;
  }>;
  subtotalPence: number;
  customerEmail?: string | null;
  userId?: string | null;
}) {
  const code = params.couponCode.trim().toUpperCase();
  const coupon = await db.coupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) {
    return { valid: false as const, error: "This promotional code is invalid or inactive." };
  }

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) {
    return { valid: false as const, error: "This promotional code is not active yet." };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { valid: false as const, error: "This promotional code has expired." };
  }
  if (
    coupon.maxRedemptions !== null &&
    coupon.redemptionCount >= coupon.maxRedemptions
  ) {
    return {
      valid: false as const,
      error: "This promotional code has reached its redemption limit.",
    };
  }
  if (params.subtotalPence < coupon.minOrderPence) {
    return {
      valid: false as const,
      error: `Minimum order of £${(coupon.minOrderPence / 100).toFixed(2)} required for this code.`,
    };
  }

  if (
    coupon.perCustomerLimit !== null &&
    (params.customerEmail || params.userId)
  ) {
    const usedCount = await db.couponRedemption.count({
      where: {
        couponId: coupon.id,
        OR: [
          ...(params.userId ? [{ userId: params.userId }] : []),
          ...(params.customerEmail
            ? [{ email: params.customerEmail.toLowerCase() }]
            : []),
        ],
      },
    });
    if (usedCount >= coupon.perCustomerLimit) {
      return {
        valid: false as const,
        error: "You have already used this promotional code the maximum number of times.",
      };
    }
  }

  let eligibleSubtotalPence = params.subtotalPence;
  const hasProductFilter = coupon.eligibleProductIds.length > 0;
  const hasCategoryFilter = coupon.eligibleCategoryIds.length > 0;

  if (hasProductFilter || hasCategoryFilter) {
    eligibleSubtotalPence = params.items
      .filter((item) => {
        const matchProd =
          hasProductFilter && coupon.eligibleProductIds.includes(item.productId);
        const matchCat =
          hasCategoryFilter && coupon.eligibleCategoryIds.includes(item.categoryId);
        return matchProd || matchCat;
      })
      .reduce((sum, i) => sum + i.lineTotalPence, 0);

    if (eligibleSubtotalPence <= 0) {
      return {
        valid: false as const,
        error: "None of the items in your basket qualify for this promotional code.",
      };
    }
  }

  const discountPence = computeDiscountPence({
    eligibleSubtotalPence,
    discountType: coupon.discountType,
    value: coupon.value,
    maxDiscountPence: coupon.maxDiscountPence,
  });

  return { valid: true as const, coupon, discountPence };
}

export async function summarizeCart(
  cart: HydratedCart,
  options?: {
    deliveryMethodId?: "standard" | "express" | "white_glove";
    customerEmail?: string | null;
    userId?: string | null;
  }
): Promise<ComputedCartSummary> {
  const config = await getStoreConfig();
  const mappedItems = cart.items.map((item) => {
    const resolved = resolveItemStockAndPrice(item);
    const lineTotalPence = resolved.unitPricePence * item.quantity;
    return {
      id: item.id,
      productId: item.productId,
      productSlug: item.product.slug,
      productName: item.product.name,
      sku: resolved.sku,
      variantId: item.variantId,
      variantName: resolved.variantName,
      imageUrl: item.variant?.imageUrl ?? item.product.images[0]?.url ?? null,
      categoryId: item.product.categoryId,
      unitPricePence: resolved.unitPricePence,
      compareAtPricePence: resolved.compareAtPricePence,
      taxRateBps: item.product.taxRateBps,
      quantity: item.quantity,
      lineTotalPence,
      availableStock: resolved.availableStock,
      inStock: resolved.availableStock >= item.quantity && resolved.availableStock > 0,
    };
  });

  const itemCount = mappedItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalPence = mappedItems.reduce((sum, i) => sum + i.lineTotalPence, 0);

  let discountPence = 0;
  let couponError: string | null = null;
  let activeCoupon: ComputedCartSummary["coupon"] = null;

  if (cart.coupon && mappedItems.length > 0) {
    const check = await validateCouponForItems({
      couponCode: cart.coupon.code,
      items: mappedItems,
      subtotalPence,
      customerEmail: options?.customerEmail,
      userId: options?.userId ?? cart.userId,
    });
    if (check.valid) {
      discountPence = check.discountPence;
      activeCoupon = {
        id: check.coupon.id,
        code: check.coupon.code,
        description: check.coupon.description,
        discountType: check.coupon.discountType,
        value: check.coupon.value,
      };
    } else {
      couponError = check.error;
    }
  }

  const discountedSubtotal = Math.max(0, subtotalPence - discountPence);
  const methodId = options?.deliveryMethodId ?? "standard";
  const selectedMethod =
    config.deliveryMethods.find((m) => m.id === methodId) ??
    config.deliveryMethods[0];

  let deliveryPence = 0;
  if (mappedItems.length > 0) {
    const freeQualifies =
      selectedMethod.freeOverPence !== null &&
      discountedSubtotal >= selectedMethod.freeOverPence;
    deliveryPence = freeQualifies ? 0 : selectedMethod.pricePence;
  }

  const totalPence = discountedSubtotal + deliveryPence;
  const taxPence = computeIncludedVatPence(totalPence, config.vatRateBps);

  const freeDeliveryRemainingPence = Math.max(
    0,
    config.freeDeliveryThresholdPence - discountedSubtotal
  );

  return {
    cartId: cart.id,
    items: mappedItems,
    itemCount,
    subtotalPence,
    discountPence,
    deliveryPence,
    taxPence,
    totalPence,
    coupon: activeCoupon,
    couponError,
    deliveryMethod: {
      id: selectedMethod.id,
      name: selectedMethod.name,
      pricePence: deliveryPence,
      estimatedDays: selectedMethod.estimatedDays,
    },
    freeDeliveryRemainingPence,
    hasStockIssue: mappedItems.some((i) => !i.inStock),
  };
}

export async function addItemToCart(params: {
  cartId: string;
  productId: string;
  variantId?: string | null;
  quantity: number;
}) {
  const product = await db.product.findUnique({
    where: { id: params.productId },
    include: {
      variants: { include: { inventory: true } },
      inventories: true,
    },
  });

  if (!product || product.status !== "PUBLISHED") {
    throw new AppError(404, "PRODUCT_UNAVAILABLE", "This product is not available for purchase.");
  }

  let variantId: string | null = params.variantId ?? null;
  let available = 0;

  if (product.variants.length > 0) {
    const selectedVariant = variantId
      ? product.variants.find((v) => v.id === variantId && v.isActive)
      : product.variants.find((v) => v.isActive);
    if (!selectedVariant) {
      throw new AppError(400, "INVALID_VARIANT", "Selected product option is unavailable.");
    }
    variantId = selectedVariant.id;
    available = selectedVariant.inventory
      ? Math.max(
          0,
          selectedVariant.inventory.quantityOnHand -
            selectedVariant.inventory.quantityReserved
        )
      : 0;
  } else {
    variantId = null;
    available = product.inventories.reduce(
      (sum, inv) => sum + Math.max(0, inv.quantityOnHand - inv.quantityReserved),
      0
    );
  }

  const existing = await db.cartItem.findFirst({
    where: {
      cartId: params.cartId,
      productId: product.id,
      variantId,
    },
  });

  const nextQty = (existing?.quantity ?? 0) + params.quantity;
  if (nextQty > available) {
    throw new AppError(
      409,
      "INSUFFICIENT_STOCK",
      available === 0
        ? "This item is currently out of stock."
        : `Only ${available} unit(s) currently available in stock.`
    );
  }

  if (existing) {
    await db.cartItem.update({
      where: { id: existing.id },
      data: { quantity: nextQty },
    });
  } else {
    await db.cartItem.create({
      data: {
        cartId: params.cartId,
        productId: product.id,
        variantId,
        quantity: params.quantity,
      },
    });
  }
}
