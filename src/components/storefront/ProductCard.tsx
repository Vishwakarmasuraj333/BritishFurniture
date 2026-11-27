"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Check, Loader2, ArrowUpRight } from "lucide-react";
import { formatGbp, computeSavingsPercent } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductImage } from "@/components/ui/ProductImage";

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  sku: string;
  pricePence: number;
  compareAtPricePence: number | null;
  availableStock: number;
  isNewArrival?: boolean;
  isBestseller?: boolean;
  category?: { name: string; slug: string } | null;
  images: Array<{ url: string; altText: string }>;
  variants?: Array<{ id: string; name: string; pricePence: number }>;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { addToCart, toggleWishlist, wishlistProductIds } = useStore();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const isSaved = wishlistProductIds.includes(product.id);
  const savings = computeSavingsPercent(
    product.pricePence,
    product.compareAtPricePence
  );
  const primaryImg = product.images[0];
  const inStock = product.availableStock > 0;
  const defaultVariantId = product.variants?.[0]?.id ?? null;

  async function handleQuickAdd() {
    if (!inStock || adding) return;
    setAdding(true);
    const ok = await addToCart(product.id, defaultVariantId, 1);
    setAdding(false);
    if (ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1800);
    }
  }

  return (
    <article className="group flex flex-col bg-paper border border-border rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-lg hover:border-oak/50">
      <div className="bf-shine-surface relative aspect-4/3 bg-white overflow-hidden border-b border-border/60">
        <Link
          href={`/products/${product.slug}`}
          className="block w-full h-full"
          aria-label={`View ${product.name}`}
        >
          <ProductImage
            src={primaryImg?.url}
            alt={primaryImg?.altText ?? product.name}
            className="w-full h-full object-contain p-5 transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {savings !== null && (
            <span className="bg-burgundy text-paper text-[10px] uppercase tracking-wider font-semibold px-2.5 py-1 rounded-md shadow-2xs">
              Save {savings}%
            </span>
          )}
          {product.isNewArrival && (
            <span className="bg-charcoal text-paper text-[10px] uppercase tracking-wider font-medium px-2.5 py-1 rounded-md">
              New
            </span>
          )}
          {!inStock && (
            <span className="bg-stone text-paper text-[10px] uppercase tracking-wider font-medium px-2.5 py-1 rounded-md">
              Out of Stock
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={() => void toggleWishlist(product.id, defaultVariantId)}
          aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-3 right-3 p-2 rounded-full border transition-all duration-200 ${
            isSaved
              ? "bg-burgundy border-burgundy text-paper shadow-sm"
              : "bg-paper/90 backdrop-blur-xs border-border text-charcoal hover:border-burgundy hover:text-burgundy"
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          {product.category ? (
            <Link
              href={`/categories/${product.category.slug}`}
              className="text-[10px] uppercase tracking-[0.16em] font-semibold text-burgundy hover:underline truncate"
            >
              {product.category.name}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-[10px] font-mono text-stone/80 shrink-0">
            {product.sku}
          </span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="font-serif text-lg font-semibold text-charcoal group-hover:text-burgundy transition-colors line-clamp-2 leading-snug mb-3"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-2 flex items-baseline justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-semibold text-charcoal tabular-nums">
                {formatGbp(product.pricePence)}
              </span>
              {product.compareAtPricePence &&
                product.compareAtPricePence > product.pricePence && (
                  <span className="text-xs text-stone line-through tabular-nums">
                    {formatGbp(product.compareAtPricePence)}
                  </span>
                )}
            </div>
            <p className="text-[11px] text-stone mt-1 flex items-center gap-1.5">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${
                  inStock ? "bg-sage" : "bg-stone/50"
                }`}
              />
              {inStock
                ? product.availableStock <= 5
                  ? `Only ${product.availableStock} left`
                  : "In stock · UK dispatch"
                : "Currently unavailable"}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-border/70 flex items-center gap-2">
          <button
            type="button"
            disabled={!inStock || adding}
            onClick={() => void handleQuickAdd()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-burgundy text-paper text-xs font-semibold py-2.5 px-3 transition-all duration-200 hover:bg-burgundy-dark active:scale-[0.99] disabled:bg-stone/40 disabled:cursor-not-allowed"
          >
            {adding ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Adding…
              </>
            ) : justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Added
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                {inStock ? "Add to Basket" : "Out of Stock"}
              </>
            )}
          </button>
          <Link
            href={`/products/${product.slug}`}
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-ivory px-3 py-2.5 text-xs font-semibold text-charcoal hover:bg-linen transition-colors"
          >
            Details
            <ArrowUpRight className="w-3.5 h-3.5 text-stone" />
          </Link>
        </div>
      </div>
    </article>
  );
}
