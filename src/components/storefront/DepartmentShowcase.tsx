"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Eye,
  Heart,
  Check,
  Loader2,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
import { formatGbp } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductImage } from "@/components/ui/ProductImage";
import type { ProductCardData } from "@/components/storefront/ProductCard";

interface SubcategoryItem {
  id: string;
  name: string;
  slug: string;
}

interface DepartmentShowcaseProps {
  title: string;
  categorySlug: string;
  subcategories: SubcategoryItem[];
  spotlight: ProductCardData | null;
  products: ProductCardData[];
}

export function DepartmentShowcase({
  title,
  categorySlug,
  subcategories,
  spotlight,
  products,
}: DepartmentShowcaseProps) {
  const { addToCart, toggleWishlist, wishlistProductIds } = useStore();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  async function handleQuickAdd(product: ProductCardData) {
    if (product.availableStock <= 0 || busyId === product.id) return;
    setBusyId(product.id);
    const ok = await addToCart(
      product.id,
      product.variants?.[0]?.id ?? null,
      1
    );
    setBusyId(null);
    if (ok) {
      setAddedId(product.id);
      setTimeout(() => setAddedId(null), 1600);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="bg-paper border border-border rounded-2xl overflow-hidden shadow-2xs grid grid-cols-1 lg:grid-cols-12">
        {/* Left Subcategory Rail */}
        <aside className="lg:col-span-2 p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-border flex flex-col justify-between bg-paper">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-charcoal mb-4">
              {title}
            </h2>
            <ul className="space-y-2 text-xs text-stone">
              {subcategories.slice(0, 11).map((sub) => (
                <li key={sub.id}>
                  <Link
                    href={`/categories/${sub.slug}`}
                    prefetch={false}
                    className="block py-0.5 hover:text-burgundy hover:translate-x-1 transition-all duration-200"
                  >
                    {sub.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <Link
            href={`/categories/${categorySlug}`}
            className="mt-6 pt-3 border-t border-border/60 text-xs italic text-stone hover:text-burgundy transition-colors inline-block"
          >
            View All
          </Link>
        </aside>

        {/* Center Spotlight Feature Tile */}
        {spotlight && (
          <div className="lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-border p-6 flex flex-col items-center justify-between text-center group overflow-hidden">
            <Link
              href={`/products/${spotlight.slug}`}
              className="bf-shine-surface w-full aspect-4/3 rounded-xl flex items-center justify-center p-3 bg-white"
            >
              <ProductImage
                src={spotlight.images[0]?.url}
                alt={spotlight.name}
                className="max-h-52 w-auto object-contain transition-transform duration-500 ease-out group-hover:scale-[1.06]"
              />
            </Link>
            <div className="space-y-4 mt-4">
              <Link
                href={`/products/${spotlight.slug}`}
                className="font-serif text-xl sm:text-2xl font-semibold text-charcoal hover:text-burgundy transition-colors line-clamp-3 leading-snug block"
              >
                {spotlight.name}
              </Link>
              <Link
                href={`/products/${spotlight.slug}`}
                className="bf-shine-surface inline-flex items-center justify-center gap-1.5 rounded-lg bg-burgundy text-paper px-6 py-2.5 text-sm font-semibold hover:bg-burgundy-dark hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 shadow-sm"
              >
                <span>Shop Now</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {/* Right 3x2 Product Grid with Hover Action Bar */}
        <div
          className={`${
            spotlight ? "lg:col-span-7" : "lg:col-span-10"
          } grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3`}
        >
          {products.slice(0, 6).map((product) => {
            const isSaved = wishlistProductIds.includes(product.id);
            const inStock = product.availableStock > 0;
            const defaultVariantId = product.variants?.[0]?.id ?? null;

            return (
              <div
                key={product.id}
                className="group relative flex flex-col justify-between p-4 sm:p-5 border-b border-r border-border/70 bg-white hover:bg-ivory/40 hover:shadow-md transition-all duration-200"
              >
                <div className="bf-shine-surface relative aspect-4/3 rounded-xl bg-white flex items-center justify-center overflow-hidden mb-3">
                  <Link
                    href={`/products/${product.slug}`}
                    prefetch={false}
                    className="w-full h-full flex items-center justify-center p-2"
                    aria-label={product.name}
                  >
                    <ProductImage
                      src={product.images[0]?.url}
                      alt={product.images[0]?.altText ?? product.name}
                      className="max-h-40 w-auto object-contain transition-transform duration-500 ease-out group-hover:scale-[1.07]"
                    />
                  </Link>

                  {/* Hover Action Icon Pill Bar */}
                  <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-paper/95 backdrop-blur-xs ring-1 ring-border rounded-xl px-2 py-1.5 shadow-lg opacity-100 lg:opacity-0 lg:translate-y-2 lg:group-hover:opacity-100 lg:group-hover:translate-y-0 lg:group-focus-within:opacity-100 lg:group-focus-within:translate-y-0 transition-all duration-200">
                    <button
                      type="button"
                      disabled={!inStock || busyId === product.id}
                      onClick={() => void handleQuickAdd(product)}
                      title={inStock ? "Add to basket" : "Out of stock"}
                      aria-label={`Add ${product.name} to basket`}
                      className="p-1.5 rounded-lg text-charcoal hover:bg-burgundy hover:text-paper disabled:opacity-40 transition-colors"
                    >
                      {busyId === product.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                      ) : addedId === product.id ? (
                        <Check className="w-4 h-4 text-sage" strokeWidth={2} />
                      ) : (
                        <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                    <Link
                      href={`/products/${product.slug}`}
                      prefetch={false}
                      title="Quick view"
                      aria-label={`Inspect ${product.name}`}
                      className="p-1.5 rounded-lg text-charcoal hover:bg-burgundy hover:text-paper transition-colors"
                    >
                      <Eye className="w-4 h-4" strokeWidth={1.75} />
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        void toggleWishlist(product.id, defaultVariantId)
                      }
                      title={isSaved ? "Remove from wishlist" : "Save to wishlist"}
                      aria-label={
                        isSaved
                          ? `Remove ${product.name} from wishlist`
                          : `Save ${product.name} to wishlist`
                      }
                      className={`p-1.5 rounded-lg transition-colors ${
                        isSaved
                          ? "text-white bg-burgundy shadow-2xs"
                          : "text-charcoal hover:bg-burgundy hover:text-paper"
                      }`}
                    >
                      <Heart
                        strokeWidth={1.75}
                        className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`}
                      />
                    </button>
                    <Link
                      href={`/products/${product.slug}`}
                      prefetch={false}
                      title="Open product page"
                      aria-label={`Open ${product.name} details`}
                      className="p-1.5 rounded-lg text-charcoal hover:bg-burgundy hover:text-paper transition-colors"
                    >
                      <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
                    </Link>
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-border/40">
                  <Link
                    href={`/products/${product.slug}`}
                    prefetch={false}
                    className="block text-xs font-medium text-charcoal group-hover:text-burgundy transition-colors truncate"
                  >
                    {product.name}
                  </Link>
                  <p className="text-sm font-semibold text-charcoal tabular-nums">
                    {formatGbp(product.pricePence)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
