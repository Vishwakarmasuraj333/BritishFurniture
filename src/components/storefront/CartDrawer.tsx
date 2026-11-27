"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  X,
  ShoppingBag,
  Trash2,
  ArrowRight,
  Truck,
  Minus,
  Plus,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatGbp } from "@/lib/money";
import { ProductImage } from "@/components/ui/ProductImage";

export function CartDrawer() {
  const { cart, cartDrawerOpen, closeCartDrawer, refreshCart, notify } = useStore();
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!cartDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCartDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cartDrawerOpen, closeCartDrawer]);

  if (!cartDrawerOpen) return null;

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

  const items = cart?.items ?? [];
  const remaining = cart?.freeDeliveryRemainingPence ?? 25000;
  const threshold = Math.max(1, (cart?.subtotalPence ?? 0) - (cart?.discountPence ?? 0) + remaining);
  const progressPct = Math.min(
    100,
    Math.round((((cart?.subtotalPence ?? 0) - (cart?.discountPence ?? 0)) / threshold) * 100)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping basket drawer"
    >
      <div
        className="fixed inset-0 bg-charcoal/55 backdrop-blur-[2px] bf-animate-fade-in"
        onClick={closeCartDrawer}
      />
      <aside className="relative w-full max-w-md bg-paper h-full shadow-2xl border-l border-border flex flex-col bf-animate-slide-left">
        {/* Header */}
        <div className="px-6 py-5 border-b border-border bg-ivory flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-burgundy" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-charcoal leading-none">
                Your Basket
              </h2>
              <p className="text-[11px] text-stone mt-1">
                {cart?.itemCount ?? 0} item(s) selected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCartDrawer}
            aria-label="Close basket drawer"
            className="p-2 rounded-lg border border-border bg-paper text-charcoal hover:bg-linen transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Delivery Progress */}
        {items.length > 0 && (
          <div className="px-6 py-3 bg-linen/70 border-b border-border text-xs space-y-2">
            <div className="flex items-center gap-2 text-charcoal font-medium">
              <Truck className="w-4 h-4 text-burgundy shrink-0" />
              <span>
                {remaining === 0
                  ? "Your order qualifies for free standard UK mainland delivery."
                  : `Add ${formatGbp(remaining)} more for free UK mainland delivery.`}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
              <div
                className="h-full bg-burgundy transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Line Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-border">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-linen mx-auto flex items-center justify-center text-stone">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <p className="font-serif text-xl font-semibold text-charcoal">
                  Your basket is empty
                </p>
                <p className="text-xs text-stone mt-1">
                  Explore commercial seating, sit-stand desks, and coordinated bundles.
                </p>
              </div>
              <Link
                href="/products"
                onClick={closeCartDrawer}
                className="inline-flex items-center gap-2 rounded-lg bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold hover:bg-burgundy-dark transition-colors"
              >
                Explore Collection <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="py-4 flex gap-3.5 items-start">
                <Link
                  href={`/products/${item.productSlug}`}
                  onClick={closeCartDrawer}
                  className="w-20 h-20 rounded-xl bg-linen/60 border border-border p-1.5 shrink-0"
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
                    onClick={closeCartDrawer}
                    className="text-xs font-semibold text-charcoal hover:text-burgundy line-clamp-2"
                  >
                    {item.productName}
                  </Link>
                  {item.variantName && (
                    <p className="text-[11px] text-stone mt-0.5">{item.variantName}</p>
                  )}
                  <p className="text-[11px] font-mono text-stone mt-0.5">
                    {item.sku}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center border border-border rounded-lg bg-ivory">
                      <button
                        type="button"
                        disabled={busyId === item.id || item.quantity <= 1}
                        onClick={() => void updateQty(item.id, item.quantity - 1)}
                        aria-label={`Decrease ${item.productName} quantity`}
                        className="p-1.5 text-charcoal disabled:opacity-40"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === item.id || item.quantity >= item.availableStock}
                        onClick={() => void updateQty(item.id, item.quantity + 1)}
                        aria-label={`Increase ${item.productName} quantity`}
                        className="p-1.5 text-charcoal disabled:opacity-40"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-charcoal tabular-nums">
                        {formatGbp(item.lineTotalPence)}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void removeItem(item.id)}
                        aria-label={`Remove ${item.productName}`}
                        className="p-1 text-stone hover:text-burgundy"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && cart && (
          <div className="p-6 border-t border-border bg-ivory space-y-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-stone">
                <span>Subtotal (inc. 20% VAT)</span>
                <span className="font-semibold text-charcoal tabular-nums">
                  {formatGbp(cart.subtotalPence)}
                </span>
              </div>
              {cart.discountPence > 0 && (
                <div className="flex justify-between text-sage font-medium">
                  <span>Discount ({cart.coupon?.code})</span>
                  <span className="tabular-nums">−{formatGbp(cart.discountPence)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-semibold text-charcoal pt-2 border-t border-border">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatGbp(cart.totalPence)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={closeCartDrawer}
                className="text-center rounded-lg border border-charcoal/30 bg-paper py-2.5 px-3 text-xs font-semibold text-charcoal hover:bg-linen transition-colors"
              >
                View Basket
              </Link>
              <Link
                href="/checkout"
                onClick={closeCartDrawer}
                aria-disabled={cart.hasStockIssue}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-burgundy text-paper py-2.5 px-3 text-xs font-semibold hover:bg-burgundy-dark transition-colors ${
                  cart.hasStockIssue ? "pointer-events-none opacity-50" : ""
                }`}
              >
                Checkout <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
