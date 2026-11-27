"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComputedCartSummary } from "@/server/services/cart.service";

interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  companyName: string | null;
  roleCode: string;
  roleName: string;
}

interface ToastMessage {
  id: string;
  text: string;
  tone: "success" | "error" | "info";
}

interface StoreContextValue {
  user: SessionUser | null;
  cart: ComputedCartSummary | null;
  wishlistProductIds: string[];
  wishlistCount: number;
  isLoadingCart: boolean;
  cartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  refreshCart: (delivery?: "standard" | "express" | "white_glove") => Promise<void>;
  refreshWishlist: () => Promise<void>;
  refreshUser: () => Promise<void>;
  addToCart: (productId: string, variantId?: string | null, quantity?: number) => Promise<boolean>;
  toggleWishlist: (productId: string, variantId?: string | null) => Promise<void>;
  notify: (text: string, tone?: "success" | "error" | "info") => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      })
  );

  const [user, setUser] = useState<SessionUser | null>(null);
  const [cart, setCart] = useState<ComputedCartSummary | null>(null);
  const [wishlistProductIds, setWishlistProductIds] = useState<string[]>([]);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [isLoadingCart, setIsLoadingCart] = useState(true);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const openCartDrawer = useCallback(() => setCartDrawerOpen(true), []);
  const closeCartDrawer = useCallback(() => setCartDrawerOpen(false), []);

  const notify = useCallback(
    (text: string, tone: "success" | "error" | "info" = "info") => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setUser(json.data?.user ?? null);
      }
    } catch {
      // ignore offline
    }
  }, []);

  const refreshCart = useCallback(
    async (delivery?: "standard" | "express" | "white_glove") => {
      try {
        const qs = delivery ? `?delivery=${delivery}` : "";
        const res = await fetch(`/api/v1/cart${qs}`, { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          setCart(json.data?.cart ?? null);
        }
      } catch {
        // ignore offline or aborted fetch during navigation
      } finally {
        setIsLoadingCart(false);
      }
    },
    []
  );

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/wishlist", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        const items = json.data?.items ?? [];
        setWishlistCount(json.data?.count ?? items.length);
        setWishlistProductIds(items.map((i: { productId: string }) => i.productId));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await Promise.all([refreshUser(), refreshCart(), refreshWishlist()]);
    })();
    return () => {
      active = false;
    };
  }, [refreshUser, refreshCart, refreshWishlist]);

  const addToCart = useCallback(
    async (productId: string, variantId?: string | null, quantity = 1) => {
      try {
        const res = await fetch("/api/v1/cart/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, variantId: variantId ?? null, quantity }),
        });
        const json = await res.json();
        if (!res.ok) {
          notify(json.error?.message ?? "Unable to add item to basket.", "error");
          return false;
        }
        setCart(json.data.cart);
        return true;
      } catch {
        notify("Network error while updating basket.", "error");
        return false;
      }
    },
    [notify]
  );

  const toggleWishlist = useCallback(
    async (productId: string, variantId?: string | null) => {
      try {
        const res = await fetch("/api/v1/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, variantId: variantId ?? null }),
        });
        const json = await res.json();
        if (!res.ok) {
          notify(json.error?.message ?? "Unable to update wishlist.", "error");
          return;
        }
        setWishlistCount(json.data.count);
        setWishlistProductIds(json.data.productIds);
      } catch {
        notify("Network error while updating wishlist.", "error");
      }
    },
    [notify]
  );

  return (
    <QueryClientProvider client={queryClient}>
      <StoreContext.Provider
        value={{
          user,
          cart,
          wishlistProductIds,
          wishlistCount,
          isLoadingCart,
          cartDrawerOpen,
          openCartDrawer,
          closeCartDrawer,
          refreshCart,
          refreshWishlist,
          refreshUser,
          addToCart,
          toggleWishlist,
          notify,
        }}
      >
        {children}

        {/* Screen-reader live region & visual toast stack */}
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-all ${
                toast.tone === "error"
                  ? "bg-red-50 border-red-300 text-red-900"
                  : toast.tone === "success"
                  ? "bg-paper border-sage/30 text-charcoal"
                  : "bg-paper border-border text-charcoal"
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      </StoreContext.Provider>
    </QueryClientProvider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
