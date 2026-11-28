import crypto from "node:crypto";
import { cookies } from "next/headers";
import { AppError } from "@/lib/api-response";
import {
  FALLBACK_COUPONS,
  getFallbackProductById,
} from "@/lib/catalog-fallback";
import { getEnv } from "@/lib/env";
import { computeDiscountPence, computeIncludedVatPence } from "@/lib/money";
import { DEFAULT_STORE_CONFIG } from "@/server/services/settings.service";
import type { ComputedCartSummary } from "@/server/services/cart.service";

const CART_COOKIE = "bf_cookie_cart";
const WISHLIST_COOKIE = "bf_cookie_wishlist";

interface StoredCartState {
  items: Array<{
    id: string;
    productId: string;
    variantId: string | null;
    quantity: number;
  }>;
  couponCode: string | null;
}

interface StoredWishlistState {
  items: Array<{
    id: string;
    productId: string;
    variantId: string | null;
  }>;
}

function signPayload(json: string): string {
  const { AUTH_SECRET } = getEnv();
  const payload = Buffer.from(json, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyPayload<T>(raw: string | undefined): T | null {
  if (!raw || !raw.includes(".")) return null;
  const [payload, sig] = raw.split(".", 2);
  if (!payload || !sig) return null;
  const { AUTH_SECRET } = getEnv();
  const expected = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

async function readCartState(): Promise<StoredCartState> {
  const store = await cookies();
  const parsed = verifyPayload<StoredCartState>(store.get(CART_COOKIE)?.value);
  if (!parsed || !Array.isArray(parsed.items)) {
    return { items: [], couponCode: null };
  }
  return {
    items: parsed.items.filter(
      (i) =>
        typeof i?.id === "string" &&
        typeof i?.productId === "string" &&
        typeof i?.quantity === "number" &&
        i.quantity > 0
    ),
    couponCode: typeof parsed.couponCode === "string" ? parsed.couponCode : null,
  };
}

async function writeCartState(state: StoredCartState): Promise<void> {
  const env = getEnv();
  const store = await cookies();
  store.set(CART_COOKIE, signPayload(JSON.stringify(state)), {
    httpOnly: true,
    sameSite: "lax",
    secure:
      env.NODE_ENV === "production" &&
      env.NEXT_PUBLIC_APP_URL.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function buildCookieCartSummary(
  state: StoredCartState,
  deliveryMethodId: "standard" | "express" | "white_glove" = "standard"
): ComputedCartSummary {
  const summaryItems: ComputedCartSummary["items"] = [];
  let hasStockIssue = false;

  for (const row of state.items) {
    const product = getFallbackProductById(row.productId);
    if (!product) continue;
    const variant = row.variantId
      ? product.variants.find((v) => v.id === row.variantId) ?? null
      : null;

    const availableStock = variant
      ? Math.max(
          0,
          variant.inventory.quantityOnHand - variant.inventory.quantityReserved
        )
      : product.availableStock;
    const unitPricePence = variant?.pricePence ?? product.pricePence;
    const lineTotalPence = unitPricePence * row.quantity;
    const inStock = row.quantity <= availableStock && availableStock > 0;
    if (!inStock) hasStockIssue = true;

    summaryItems.push({
      id: row.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      sku: variant?.sku ?? product.sku,
      variantId: variant?.id ?? null,
      variantName: variant?.name ?? null,
      imageUrl: product.images[0]?.url ?? null,
      categoryId: product.categoryId,
      unitPricePence,
      compareAtPricePence:
        variant?.compareAtPricePence ?? product.compareAtPricePence,
      taxRateBps: DEFAULT_STORE_CONFIG.vatRateBps,
      quantity: row.quantity,
      lineTotalPence,
      availableStock,
      inStock,
    });
  }

  const itemCount = summaryItems.reduce((s, i) => s + i.quantity, 0);
  const subtotalPence = summaryItems.reduce((s, i) => s + i.lineTotalPence, 0);

  let coupon: ComputedCartSummary["coupon"] = null;
  let couponError: string | null = null;
  let discountPence = 0;

  if (state.couponCode) {
    const match = FALLBACK_COUPONS.find(
      (c) => c.code === state.couponCode?.toUpperCase()
    );
    if (!match) {
      couponError = "Promo code is not recognised.";
    } else if (subtotalPence < match.minOrderPence) {
      couponError = `Minimum order spend not met for ${match.code}.`;
    } else {
      discountPence = computeDiscountPence({
        eligibleSubtotalPence: subtotalPence,
        discountType: match.discountType,
        value: match.value,
      });
      coupon = {
        id: match.id,
        code: match.code,
        description: match.description,
        discountType: match.discountType,
        value: match.value,
      };
    }
  }

  const method =
    DEFAULT_STORE_CONFIG.deliveryMethods.find((m) => m.id === deliveryMethodId) ??
    DEFAULT_STORE_CONFIG.deliveryMethods[0];

  const afterDiscount = Math.max(0, subtotalPence - discountPence);
  const deliveryPence =
    summaryItems.length === 0
      ? 0
      : method.freeOverPence !== null && afterDiscount >= method.freeOverPence
        ? 0
        : method.pricePence;

  const freeDeliveryRemainingPence =
    method.freeOverPence !== null
      ? Math.max(0, method.freeOverPence - afterDiscount)
      : 0;

  const totalPence = afterDiscount + deliveryPence;
  const taxPence = computeIncludedVatPence(
    totalPence,
    DEFAULT_STORE_CONFIG.vatRateBps
  );

  return {
    cartId: "cookie-cart",
    items: summaryItems,
    itemCount,
    subtotalPence,
    discountPence,
    deliveryPence,
    taxPence,
    totalPence,
    coupon,
    couponError,
    deliveryMethod: {
      id: method.id,
      name: method.name,
      pricePence: deliveryPence,
      estimatedDays: method.estimatedDays,
    },
    freeDeliveryRemainingPence,
    hasStockIssue,
  };
}

export async function getCookieCartSummary(
  deliveryMethodId: "standard" | "express" | "white_glove" = "standard"
) {
  const state = await readCartState();
  return buildCookieCartSummary(state, deliveryMethodId);
}

export async function addCookieCartItem(params: {
  productId: string;
  variantId?: string | null;
  quantity: number;
}) {
  const product = getFallbackProductById(params.productId);
  if (!product) {
    throw new AppError(404, "PRODUCT_NOT_FOUND", "Product is no longer available.");
  }
  const variant = params.variantId
    ? product.variants.find((v) => v.id === params.variantId) ?? null
    : null;
  if (params.variantId && !variant) {
    throw new AppError(404, "VARIANT_NOT_FOUND", "Selected variant not found.");
  }

  const available = variant
    ? Math.max(
        0,
        variant.inventory.quantityOnHand - variant.inventory.quantityReserved
      )
    : product.availableStock;

  const state = await readCartState();
  const existing = state.items.find(
    (i) => i.productId === product.id && i.variantId === (variant?.id ?? null)
  );
  const desiredQty = (existing?.quantity ?? 0) + params.quantity;
  if (desiredQty > available) {
    throw new AppError(
      409,
      "INSUFFICIENT_STOCK",
      available <= 0
        ? "This item is currently out of stock."
        : `Only ${available} unit(s) available in stock.`
    );
  }

  if (existing) {
    existing.quantity = desiredQty;
  } else {
    state.items.push({
      id: `ci-${crypto.randomBytes(8).toString("hex")}`,
      productId: product.id,
      variantId: variant?.id ?? null,
      quantity: params.quantity,
    });
  }

  await writeCartState(state);
  return buildCookieCartSummary(state);
}

export async function updateCookieCartItem(itemId: string, quantity: number) {
  const state = await readCartState();
  const idx = state.items.findIndex((i) => i.id === itemId);
  if (idx === -1) {
    throw new AppError(404, "CART_ITEM_NOT_FOUND", "Basket item not found.");
  }

  if (quantity === 0) {
    state.items.splice(idx, 1);
  } else {
    const row = state.items[idx];
    const product = getFallbackProductById(row.productId);
    const variant =
      product && row.variantId
        ? product.variants.find((v) => v.id === row.variantId) ?? null
        : null;
    const available = variant
      ? Math.max(
          0,
          variant.inventory.quantityOnHand - variant.inventory.quantityReserved
        )
      : product?.availableStock ?? 0;

    if (quantity > available) {
      throw new AppError(
        409,
        "INSUFFICIENT_STOCK",
        `Only ${available} unit(s) currently available in stock.`
      );
    }
    row.quantity = quantity;
  }

  await writeCartState(state);
  return buildCookieCartSummary(state);
}

export async function applyCookieCartCoupon(code: string | null) {
  const state = await readCartState();
  if (code === null) {
    state.couponCode = null;
    await writeCartState(state);
    return buildCookieCartSummary(state);
  }

  const normalized = code.trim().toUpperCase();
  const summary = buildCookieCartSummary(state);
  if (summary.items.length === 0) {
    throw new AppError(400, "EMPTY_CART", "Add items to your basket before applying a code.");
  }

  const match = FALLBACK_COUPONS.find((c) => c.code === normalized);
  if (!match) {
    throw new AppError(400, "INVALID_COUPON", "Promo code is invalid or expired.");
  }
  if (summary.subtotalPence < match.minOrderPence) {
    throw new AppError(
      400,
      "INVALID_COUPON",
      `This code requires a minimum spend of £${(match.minOrderPence / 100).toFixed(2)}.`
    );
  }

  state.couponCode = match.code;
  await writeCartState(state);
  return buildCookieCartSummary(state);
}

async function readWishlistState(): Promise<StoredWishlistState> {
  const store = await cookies();
  const parsed = verifyPayload<StoredWishlistState>(
    store.get(WISHLIST_COOKIE)?.value
  );
  if (!parsed || !Array.isArray(parsed.items)) {
    return { items: [] };
  }
  return {
    items: parsed.items.filter(
      (i) => typeof i?.id === "string" && typeof i?.productId === "string"
    ),
  };
}

async function writeWishlistState(state: StoredWishlistState): Promise<void> {
  const env = getEnv();
  const store = await cookies();
  store.set(WISHLIST_COOKIE, signPayload(JSON.stringify(state)), {
    httpOnly: true,
    sameSite: "lax",
    secure:
      env.NODE_ENV === "production" &&
      env.NEXT_PUBLIC_APP_URL.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function getCookieWishlistItems() {
  const state = await readWishlistState();
  return state.items
    .map((row) => {
      const product = getFallbackProductById(row.productId);
      if (!product) return null;
      const variant = row.variantId
        ? product.variants.find((v) => v.id === row.variantId) ?? null
        : null;
      return {
        id: row.id,
        productId: row.productId,
        variantId: variant?.id ?? null,
        product: {
          ...product,
          images: product.images.slice(0, 1),
          category: { name: product.category.name, slug: product.category.slug },
        },
        variant,
      };
    })
    .filter((i): i is NonNullable<typeof i> => Boolean(i));
}

export async function toggleCookieWishlistItem(params: {
  productId: string;
  variantId?: string | null;
}) {
  const state = await readWishlistState();
  const existingIdx = state.items.findIndex(
    (i) =>
      i.productId === params.productId &&
      i.variantId === (params.variantId ?? null)
  );

  let action: "added" | "removed";
  if (existingIdx >= 0) {
    state.items.splice(existingIdx, 1);
    action = "removed";
  } else {
    state.items.unshift({
      id: `wi-${crypto.randomBytes(6).toString("hex")}`,
      productId: params.productId,
      variantId: params.variantId ?? null,
    });
    action = "added";
  }

  await writeWishlistState(state);
  const validItems = await getCookieWishlistItems();
  return {
    action,
    count: validItems.length,
    productIds: validItems.map((i) => i.productId),
  };
}
