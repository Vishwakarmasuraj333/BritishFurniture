"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Heart,
  ShoppingBag,
  ZoomIn,
  Check,
  Truck,
  RotateCcw,
  Star,
  X,
  ShieldCheck,
  Minus,
  Plus,
} from "lucide-react";
import { formatGbp, computeSavingsPercent } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductImage } from "@/components/ui/ProductImage";

interface VariantOption {
  id: string;
  sku: string;
  name: string;
  pricePence: number;
  compareAtPricePence: number | null;
  imageUrl: string | null;
  inventory: { quantityOnHand: number; quantityReserved: number } | null;
}

interface ReviewItem {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

interface ProductDetailClientProps {
  product: {
    id: string;
    name: string;
    slug: string;
    sku: string;
    status: string;
    pricePence: number;
    compareAtPricePence: number | null;
    shortDescription: string | null;
    description: string | null;
    dimensions: string | null;
    materialsAndCare: string | null;
    leadTimeDays: number | null;
    availableStock: number;
    images: Array<{ id: string; url: string; altText: string }>;
    variants: VariantOption[];
    attributes: Array<{ id: string; name: string; value: string }>;
    reviews: ReviewItem[];
  };
  freeDeliveryThresholdPence: number;
  returnWindowDays: number;
}

export function ProductDetailClient({
  product,
  freeDeliveryThresholdPence,
  returnWindowDays,
}: ProductDetailClientProps) {
  const { addToCart, openCartDrawer, toggleWishlist, wishlistProductIds, user, notify } =
    useStore();

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(() => {
    const firstInStock = product.variants.find(
      (v) =>
        v.inventory &&
        v.inventory.quantityOnHand - v.inventory.quantityReserved > 0
    );
    return firstInStock?.id ?? product.variants[0]?.id ?? null;
  });
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomOpen]);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? null;

  const activePrice = selectedVariant
    ? selectedVariant.pricePence
    : product.pricePence;
  const activeCompare = selectedVariant
    ? selectedVariant.compareAtPricePence
    : product.compareAtPricePence;
  const activeSku = selectedVariant ? selectedVariant.sku : product.sku;
  const activeStock = selectedVariant
    ? selectedVariant.inventory
      ? Math.max(
          0,
          selectedVariant.inventory.quantityOnHand -
            selectedVariant.inventory.quantityReserved
        )
      : 0
    : product.availableStock;

  const isDiscontinued = product.status === "DISCONTINUED";
  const inStock = !isDiscontinued && activeStock > 0;
  const savings = computeSavingsPercent(activePrice, activeCompare);
  const isSaved = wishlistProductIds.includes(product.id);
  const activeImage =
    product.images[selectedImageIdx] ?? product.images[0] ?? null;

  async function handleAddToBasket() {
    if (!inStock || adding) return;
    setAdding(true);
    const ok = await addToCart(product.id, selectedVariant?.id ?? null, quantity);
    setAdding(false);
    if (ok) {
      openCartDrawer();
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setReviewSubmitting(true);
    try {
      const res = await fetch("/api/v1/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: reviewRating,
          title: reviewTitle,
          body: reviewBody,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message ?? "Unable to submit review.", "error");
      } else {
        notify(json.data.message, "success");
        setReviewTitle("");
        setReviewBody("");
      }
    } catch {
      notify("Network error submitting review.", "error");
    } finally {
      setReviewSubmitting(false);
    }
  }

  return (
    <div className="space-y-14 bf-animate-fade-in">
      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Gallery Studio */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-28">
          <div className="relative aspect-4/3 bg-paper border border-border rounded-3xl overflow-hidden group shadow-sm">
            <ProductImage
              src={selectedVariant?.imageUrl ?? activeImage?.url}
              alt={activeImage?.altText ?? product.name}
              className="w-full h-full object-contain p-8 transition-transform duration-500 group-hover:scale-[1.03]"
            />
            {savings !== null && (
              <span className="absolute top-4 left-4 rounded-lg bg-burgundy text-paper text-xs font-semibold px-3 py-1">
                Save {savings}%
              </span>
            )}
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Zoom product image"
              className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-xl bg-paper/95 backdrop-blur-xs border border-border px-3.5 py-2 text-xs font-semibold text-charcoal hover:bg-linen transition-colors shadow-xs"
            >
              <ZoomIn className="w-4 h-4 text-burgundy" />
              Inspect Zoom
            </button>
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-20 rounded-2xl border bg-paper p-2 shrink-0 transition-all ${
                    idx === selectedImageIdx
                      ? "border-burgundy ring-2 ring-burgundy/20"
                      : "border-border hover:border-oak"
                  }`}
                >
                  <ProductImage
                    src={img.url}
                    alt={img.altText}
                    className="w-full h-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Studio */}
        <div className="lg:col-span-6 space-y-6 bg-paper border border-border rounded-3xl p-6 sm:p-8 shadow-2xs">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-mono uppercase tracking-widest text-stone bg-ivory border border-border px-2.5 py-1 rounded-md">
                SKU: {activeSku}
              </span>
              <span className="text-[11px] uppercase tracking-wider font-semibold text-burgundy">
                UK Commercial Specification
              </span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal leading-tight">
              {product.name}
            </h1>

            {product.shortDescription && (
              <p className="mt-3 text-sm sm:text-base text-stone leading-relaxed">
                {product.shortDescription}
              </p>
            )}
          </div>

          {/* Pricing Block */}
          <div className="flex flex-wrap items-baseline gap-3 py-4 border-y border-border">
            <span className="text-3xl sm:text-4xl font-semibold text-charcoal tabular-nums">
              {formatGbp(activePrice)}
            </span>
            {activeCompare && activeCompare > activePrice && (
              <span className="text-lg text-stone line-through tabular-nums">
                {formatGbp(activeCompare)}
              </span>
            )}
            <span className="text-xs text-stone ml-auto">Inc. 20% UK VAT</span>
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-charcoal mb-3">
                Select Option / Finish
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {product.variants.map((variant) => {
                  const vStock = variant.inventory
                    ? Math.max(
                        0,
                        variant.inventory.quantityOnHand -
                          variant.inventory.quantityReserved
                      )
                    : 0;
                  const active = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`text-left rounded-2xl border p-3.5 transition-all ${
                        active
                          ? "border-burgundy bg-burgundy-soft/50 ring-1 ring-burgundy/25"
                          : "border-border bg-ivory hover:bg-linen/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-charcoal">
                          {variant.name}
                        </span>
                        {active && <Check className="w-4 h-4 text-burgundy shrink-0" />}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone tabular-nums">
                        <span className="font-semibold text-charcoal">
                          {formatGbp(variant.pricePence)}
                        </span>
                        <span>{vStock > 0 ? `${vStock} in stock` : "Out of stock"}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stock Status */}
          <div className="rounded-xl bg-ivory border border-border px-4 py-3 text-xs sm:text-sm">
            {isDiscontinued ? (
              <p className="text-burgundy font-semibold">
                This item has been discontinued and is no longer available to order.
              </p>
            ) : inStock ? (
              <p className="text-sage font-semibold flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sage" />
                In Stock ({activeStock} available) · Estimated dispatch in{" "}
                {product.leadTimeDays ?? 5} working days
              </p>
            ) : (
              <p className="text-burgundy font-semibold">
                Currently out of stock — contact our Southampton trade desk for restock dates.
              </p>
            )}
          </div>

          {/* Quantity + Add to Basket + Wishlist */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="inline-flex items-center justify-between border border-border rounded-xl bg-ivory">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || !inStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-4 py-3.5 text-charcoal disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 py-3 text-sm font-semibold min-w-[44px] text-center tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!inStock || quantity >= activeStock}
                onClick={() => setQuantity((q) => Math.min(activeStock, q + 1))}
                className="px-4 py-3.5 text-charcoal disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock || adding}
              onClick={() => void handleAddToBasket()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy text-paper px-6 py-3.5 text-sm font-semibold hover:bg-burgundy-dark transition-all active:scale-[0.99] disabled:bg-stone/40 disabled:cursor-not-allowed shadow-sm"
            >
              <ShoppingBag className="w-4 h-4" />
              {adding
                ? "Adding to Basket…"
                : inStock
                ? "Add to Basket"
                : "Out of Stock"}
            </button>

            <button
              type="button"
              onClick={() => void toggleWishlist(product.id, selectedVariant?.id ?? null)}
              aria-label={isSaved ? "Remove from wishlist" : "Save to wishlist"}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3.5 text-sm font-semibold transition-colors ${
                isSaved
                  ? "border-burgundy bg-burgundy-soft text-burgundy"
                  : "border-border bg-ivory text-charcoal hover:bg-linen"
              }`}
            >
              <Heart className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
              <span>{isSaved ? "Saved" : "Save"}</span>
            </button>
          </div>

          {/* Delivery & Returns Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl border border-border bg-ivory p-4 flex items-start gap-3 text-xs">
              <Truck className="w-4 h-4 text-burgundy shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-charcoal">UK Mainland Delivery</p>
                <p className="text-stone mt-0.5 leading-relaxed">
                  Free over {formatGbp(freeDeliveryThresholdPence)}, or £19.95 standard.
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-ivory p-4 flex items-start gap-3 text-xs">
              <RotateCcw className="w-4 h-4 text-burgundy shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-charcoal">
                  {returnWindowDays}-Day Returns
                </p>
                <p className="text-stone mt-0.5 leading-relaxed">
                  Unused stocked items in original packaging.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-stone pt-2 border-t border-border/60">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sage" />
              Trade bulk order pricing available
            </span>
            <Link href="/contact?type=SPECIAL_ORDER" className="text-burgundy font-semibold hover:underline">
              Enquire for bulk →
            </Link>
          </div>
        </div>
      </div>

      {/* Specifications, Description & Care */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-10 border-t border-border">
        <div className="lg:col-span-7 space-y-6 bg-paper border border-border rounded-3xl p-6 sm:p-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-burgundy font-semibold mb-1.5">
              Architecture &amp; Ergonomics
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-charcoal mb-3">
              Product Overview
            </h2>
            <p className="text-sm sm:text-base text-stone leading-relaxed whitespace-pre-line">
              {product.description ||
                product.shortDescription ||
                "Commercial workspace furniture supplied by British Furniture."}
            </p>
          </div>

          {product.materialsAndCare && (
            <div className="pt-6 border-t border-border">
              <h3 className="font-serif text-xl font-semibold text-charcoal mb-2">
                Materials &amp; Care Instructions
              </h3>
              <p className="text-sm text-stone leading-relaxed">
                {product.materialsAndCare}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="bg-paper border border-border rounded-3xl p-6 sm:p-8">
            <p className="text-[11px] uppercase tracking-[0.18em] text-burgundy font-semibold mb-1.5">
              Technical Sheet
            </p>
            <h2 className="font-serif text-2xl font-semibold text-charcoal mb-4">
              Specifications &amp; Dimensions
            </h2>
            <dl className="divide-y divide-border text-sm">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-stone">SKU</dt>
                <dd className="font-mono font-medium text-charcoal text-right">
                  {activeSku}
                </dd>
              </div>
              {product.dimensions && (
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-stone">Dimensions</dt>
                  <dd className="font-medium text-charcoal text-right">
                    {product.dimensions}
                  </dd>
                </div>
              )}
              {product.attributes.map((attr) => (
                <div key={attr.id} className="py-3 flex justify-between gap-4">
                  <dt className="text-stone">{attr.name}</dt>
                  <dd className="font-medium text-charcoal text-right">
                    {attr.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="pt-10 border-t border-border grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-charcoal">
            Customer Reviews ({product.reviews.length})
          </h2>
          {product.reviews.length === 0 ? (
            <div className="rounded-2xl bg-paper border border-border p-6 text-sm text-stone">
              No moderated reviews published for this piece yet.
            </div>
          ) : (
            <div className="space-y-4">
              {product.reviews.map((r) => (
                <article
                  key={r.id}
                  className="bg-paper border border-border rounded-2xl p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-oak">
                      {Array.from({ length: r.rating }).map((_, idx) => (
                        <Star key={idx} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    {r.isVerifiedPurchase && (
                      <span className="text-[11px] font-semibold text-sage">
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-charcoal">{r.title}</h3>
                  <p className="text-xs text-stone leading-relaxed">{r.body}</p>
                  <p className="text-[11px] text-stone">By {r.authorName}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="bg-paper border border-border rounded-3xl p-6 sm:p-7">
            <h3 className="font-serif text-2xl font-semibold text-charcoal mb-2">
              Write a Review
            </h3>
            {user ? (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1">
                    Rating
                  </label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="w-full rounded-xl border border-border bg-ivory px-3 py-2.5 text-sm"
                  >
                    <option value={5}>5 Stars — Excellent</option>
                    <option value={4}>4 Stars — Very Good</option>
                    <option value={3}>3 Stars — Satisfactory</option>
                    <option value={2}>2 Stars — Below Expectations</option>
                    <option value={1}>1 Star — Poor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1">
                    Headline
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Summarise your experience"
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1">
                    Review
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder="Share build quality, comfort, or delivery notes…"
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className="rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold hover:bg-burgundy-dark disabled:opacity-50"
                >
                  {reviewSubmitting ? "Submitting…" : "Submit for Moderation"}
                </button>
              </form>
            ) : (
              <p className="text-xs text-stone leading-relaxed">
                Please{" "}
                <Link href="/account/login" className="text-burgundy underline font-semibold">
                  sign in
                </Link>{" "}
                to submit a moderated customer review.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Lightbox Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/80 backdrop-blur-xs flex items-center justify-center p-4 bf-animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed product image"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-w-4xl w-full bg-paper rounded-3xl p-6 sm:p-8 shadow-2xl bf-animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom modal"
              className="absolute top-4 right-4 p-2 rounded-full bg-charcoal text-paper hover:bg-burgundy transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <ProductImage
              src={selectedVariant?.imageUrl ?? activeImage?.url}
              alt={activeImage?.altText ?? product.name}
              className="w-full max-h-[75vh] object-contain"
            />
            <p className="text-center text-xs text-stone mt-4">
              {product.name} · SKU {activeSku}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
