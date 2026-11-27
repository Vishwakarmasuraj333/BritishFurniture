"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Trash2,
  ShoppingBag,
  Tag,
  ArrowRight,
  AlertTriangle,
  Truck,
  Minus,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { formatGbp } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductImage } from "@/components/ui/ProductImage";

export default function CartPage() {
  const { cart, isLoadingCart, refreshCart, notify } = useStore();
  const [couponInput, setCouponInput] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  async function updateQty(itemId: string, quantity: number) {
    setBusyId(itemId);
    try {
      const res = await fetch(`/api/v1/cart/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message ?? "Unable to update quantity.", "error");
      } else {
        await refreshCart();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function removeItem(itemId: string) {
    setBusyId(itemId);
    try {
      await fetch(`/api/v1/cart/items/${itemId}`, { method: "DELETE" });
      await refreshCart();
    } finally {
      setBusyId(null);
    }
  }

  async function handleApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplyingCoupon(true);
    try {
      const res = await fetch("/api/v1/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message ?? "Invalid promotional code.", "error");
      } else {
        notify("Promotional code applied.", "success");
        setCouponInput("");
        await refreshCart();
      }
    } finally {
      setApplyingCoupon(false);
    }
  }

  async function handleRemoveCoupon() {
    await fetch("/api/v1/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_coupon" }),
    });
    await refreshCart();
  }

  if (isLoadingCart) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-linen rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-64 bg-paper border border-border rounded-3xl" />
          <div className="lg:col-span-4 h-72 bg-paper border border-border rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center bf-animate-fade-in">
        <div className="bg-paper border border-border rounded-3xl p-10 sm:p-12 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-linen mx-auto mb-4 flex items-center justify-center text-burgundy">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal mb-2">
            Your basket is empty
          </h1>
          <p className="text-sm text-stone mb-7 leading-relaxed">
            Explore our ergonomic seating, architectural soft seating, desks, and coordinated workstation bundles.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-6 py-3 text-sm font-semibold hover:bg-burgundy-dark transition-colors"
          >
            Browse Catalogue <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const threshold = Math.max(
    1,
    cart.subtotalPence - cart.discountPence + cart.freeDeliveryRemainingPence
  );
  const progressPct = Math.min(
    100,
    Math.round(((cart.subtotalPence - cart.discountPence) / threshold) * 100)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 bf-animate-fade-in">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold mb-1.5">
            Order Preparation
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal">
            Shopping Basket
          </h1>
        </div>

        <div className="w-full md:w-96 bg-paper border border-border rounded-2xl p-4 space-y-2">
          <p className="text-xs font-medium text-charcoal flex items-center gap-2">
            <Truck className="w-4 h-4 text-burgundy shrink-0" />
            {cart.freeDeliveryRemainingPence === 0
              ? "Your order qualifies for free standard UK mainland delivery."
              : `Add ${formatGbp(cart.freeDeliveryRemainingPence)} more for free UK mainland delivery.`}
          </p>
          <div className="h-1.5 w-full rounded-full bg-linen overflow-hidden">
            <div
              className="h-full bg-burgundy transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {cart.hasStockIssue && (
        <div
          role="alert"
          className="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-900 flex items-center gap-2.5"
        >
          <AlertTriangle className="w-5 h-5 shrink-0" />
          One or more items exceed current stock levels. Please adjust quantities before checkout.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Line Items */}
        <div className="lg:col-span-8 space-y-4">
          {cart.items.map((item) => (
            <div
              key={item.id}
              className="bg-paper border border-border rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center shadow-2xs"
            >
              <Link
                href={`/products/${item.productSlug}`}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-ivory border border-border p-2.5 shrink-0"
              >
                <ProductImage
                  src={item.imageUrl}
                  alt={item.productName}
                  className="w-full h-full object-contain"
                />
              </Link>

              <div className="flex-1 min-w-0">
                <Link
                  href={`/products/${item.productSlug}`}
                  className="font-serif text-lg font-semibold text-charcoal hover:text-burgundy transition-colors"
                >
                  {item.productName}
                </Link>
                {item.variantName && (
                  <p className="text-xs text-stone mt-1">{item.variantName}</p>
                )}
                <p className="text-[11px] font-mono text-stone mt-1">
                  SKU: {item.sku} · {formatGbp(item.unitPricePence)} each
                </p>
                {!item.inStock && (
                  <p className="text-xs text-burgundy font-semibold mt-1.5">
                    Only {item.availableStock} left in stock
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4 self-end sm:self-center">
                <div className="inline-flex items-center border border-border rounded-xl bg-ivory">
                  <button
                    type="button"
                    disabled={busyId === item.id || item.quantity <= 1}
                    onClick={() => void updateQty(item.id, item.quantity - 1)}
                    aria-label="Decrease quantity"
                    className="p-2.5 text-charcoal disabled:opacity-40"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-sm font-semibold tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    disabled={busyId === item.id || item.quantity >= item.availableStock}
                    onClick={() => void updateQty(item.id, item.quantity + 1)}
                    aria-label="Increase quantity"
                    className="p-2.5 text-charcoal disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-right min-w-[92px]">
                  <p className="text-base font-semibold text-charcoal tabular-nums">
                    {formatGbp(item.lineTotalPence)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void removeItem(item.id)}
                  aria-label={`Remove ${item.productName}`}
                  className="p-2 rounded-lg text-stone hover:text-burgundy hover:bg-linen transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-4 bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-5 sticky top-28 shadow-xs">
          <h2 className="font-serif text-2xl font-semibold text-charcoal">
            Order Summary
          </h2>

          {/* Coupon Form */}
          <form onSubmit={handleApplyCoupon} className="space-y-2.5">
            <label
              htmlFor="coupon-code"
              className="text-[11px] font-semibold uppercase tracking-wider text-stone flex items-center gap-1.5"
            >
              <Tag className="w-3.5 h-3.5 text-burgundy" />
              Promotional Code
            </label>
            <div className="flex gap-2">
              <input
                id="coupon-code"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="e.g. WELCOME10"
                className="flex-1 rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm uppercase focus:bg-paper focus:border-burgundy focus:outline-none"
              />
              <button
                type="submit"
                disabled={applyingCoupon}
                className="rounded-xl border border-charcoal px-4 py-2.5 text-xs font-semibold text-charcoal hover:bg-charcoal hover:text-ivory transition-colors"
              >
                Apply
              </button>
            </div>
            {cart.coupon && (
              <div className="flex items-center justify-between text-xs bg-linen px-3.5 py-2.5 rounded-xl border border-border">
                <span className="font-medium text-sage">
                  Code <strong>{cart.coupon.code}</strong> applied
                </span>
                <button
                  type="button"
                  onClick={() => void handleRemoveCoupon()}
                  className="text-burgundy font-semibold underline"
                >
                  Remove
                </button>
              </div>
            )}
            {cart.couponError && (
              <p className="text-xs text-burgundy font-medium">{cart.couponError}</p>
            )}
          </form>

          <dl className="space-y-2.5 text-sm border-t border-border pt-4">
            <div className="flex justify-between">
              <dt className="text-stone">Subtotal (inc. VAT)</dt>
              <dd className="font-medium text-charcoal tabular-nums">
                {formatGbp(cart.subtotalPence)}
              </dd>
            </div>
            {cart.discountPence > 0 && (
              <div className="flex justify-between text-sage font-medium">
                <dt>Promotional Discount</dt>
                <dd className="tabular-nums">−{formatGbp(cart.discountPence)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-stone">Estimated Standard Delivery</dt>
              <dd className="font-medium text-charcoal tabular-nums">
                {cart.deliveryPence === 0 ? "Free" : formatGbp(cart.deliveryPence)}
              </dd>
            </div>
            <div className="flex justify-between text-xs text-stone">
              <dt>Included UK VAT (20%)</dt>
              <dd className="tabular-nums">{formatGbp(cart.taxPence)}</dd>
            </div>
            <div className="flex justify-between text-lg font-semibold text-charcoal border-t border-border pt-3">
              <dt>Estimated Total</dt>
              <dd className="tabular-nums">{formatGbp(cart.totalPence)}</dd>
            </div>
          </dl>

          <Link
            href="/checkout"
            aria-disabled={cart.hasStockIssue}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy text-paper py-3.5 px-5 text-sm font-semibold hover:bg-burgundy-dark transition-colors shadow-sm ${
              cart.hasStockIssue ? "pointer-events-none opacity-50" : ""
            }`}
          >
            Proceed to Checkout
            <ArrowRight className="w-4 h-4" />
          </Link>

          <p className="text-[11px] text-stone flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-sage" />
            Server-verified GBP totals &amp; stock check
          </p>
        </aside>
      </div>
    </div>
  );
}
