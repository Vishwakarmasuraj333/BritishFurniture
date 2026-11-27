
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2, ShoppingBag, Heart, ArrowRight } from "lucide-react";
import { formatGbp } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductImage } from "@/components/ui/ProductImage";

interface WishlistRow {
  id: string;
  productId: string;
  variantId: string | null;
  product: {
    id: string;
    slug: string;
    name: string;
    pricePence: number;
    availableStock: number;
    images: Array<{ url: string; altText: string }>;
  };
  variant: { id: string; name: string; pricePence: number } | null;
}

export default function WishlistPage() {
  const { addToCart, openCartDrawer, toggleWishlist } = useStore();
  const [items, setItems] = useState<WishlistRow[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadWishlist() {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/wishlist", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setItems(json.data?.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/v1/wishlist", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json) setItems(json.data?.items ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRemove(item: WishlistRow) {
    await toggleWishlist(item.productId, item.variantId);
    await loadWishlist();
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 bf-animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6 mb-8">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold mb-1.5">
            Project Shortlist
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal">
            Saved Wishlist
          </h1>
          <p className="text-sm text-stone mt-1">
            Compare seating, desks, and finishes for your workspace project.
          </p>
        </div>
        <Link
          href="/products"
          className="text-xs uppercase tracking-widest font-semibold text-burgundy hover:underline inline-flex items-center gap-1"
        >
          Continue Browsing <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 bg-paper border border-border rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-paper border border-border rounded-3xl p-10 sm:p-14 text-center max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-full bg-linen mx-auto mb-4 flex items-center justify-center text-burgundy">
            <Heart className="w-6 h-6" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-charcoal mb-2">
            Your wishlist is empty
          </h2>
          <p className="text-sm text-stone mb-6 leading-relaxed">
            Save chairs, desks, or soft seating while browsing to compare options and pricing later.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-6 py-3 text-sm font-semibold hover:bg-burgundy-dark"
          >
            Explore Catalogue <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const price = item.variant?.pricePence ?? item.product.pricePence;
            const inStock = item.product.availableStock > 0;
            return (
              <div
                key={item.id}
                className="bg-paper border border-border rounded-2xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                <Link
                  href={`/products/${item.product.slug}`}
                  className="aspect-4/3 bg-ivory border-b border-border/60 p-5 block"
                >
                  <ProductImage
                    src={item.product.images[0]?.url}
                    alt={item.product.name}
                    className="w-full h-full object-contain"
                  />
                </Link>
                <div className="p-5 flex flex-col flex-1">
                  <Link
                    href={`/products/${item.product.slug}`}
                    className="font-serif text-lg font-semibold text-charcoal hover:text-burgundy line-clamp-2"
                  >
                    {item.product.name}
                  </Link>
                  {item.variant && (
                    <p className="text-xs text-stone mt-1">{item.variant.name}</p>
                  )}
                  <p className="text-lg font-semibold text-charcoal mt-2 tabular-nums">
                    {formatGbp(price)}
                  </p>
                  <div className="mt-auto pt-4 flex gap-2">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={async () => {
                        const ok = await addToCart(item.productId, item.variantId, 1);
                        if (ok) openCartDrawer();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-burgundy text-paper py-2.5 px-3 text-xs font-semibold hover:bg-burgundy-dark disabled:bg-stone/40"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {inStock ? "Move to Basket" : "Out of Stock"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemove(item)}
                      aria-label={`Remove ${item.product.name} from wishlist`}
                      className="rounded-xl border border-border bg-ivory p-2.5 text-stone hover:text-burgundy hover:border-burgundy transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
