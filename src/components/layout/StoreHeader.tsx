"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { formatGbp } from "@/lib/money";
import { BrandLogo } from "@/components/ui/BrandElements";
import { ProductImage } from "@/components/ui/ProductImage";

export interface NavCategory {
  id: string;
  name: string;
  slug: string;
  children: Array<{ id: string; name: string; slug: string }>;
}

interface SearchSuggestion {
  id: string;
  slug: string;
  name: string;
  sku: string;
  pricePence: number;
  images: Array<{ url: string }>;
}

interface StoreHeaderProps {
  categories: NavCategory[];
  announcementEnabled: boolean;
  announcementText: string;
  supportPhone: string;
}

export function StoreHeader({
  categories,
  announcementEnabled,
  announcementText,
  supportPhone,
}: StoreHeaderProps) {
  const router = useRouter();
  const { user, cart, wishlistCount, openCartDrawer } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileCat, setExpandedMobileCat] = useState<string | null>(null);
  const [openDesktopMenu, setOpenDesktopMenu] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/search?q=${encodeURIComponent(q)}&mode=suggest`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const json = await res.json();
          setSuggestions(json.data?.products ?? []);
          setShowSuggestions(true);
        }
      } catch {
        // ignore abort
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDesktopMenu(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!openDesktopMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenDesktopMenu(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openDesktopMenu]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    setShowSuggestions(false);
    setMobileOpen(false);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/products");
  }

  const cartCount = cart?.itemCount ?? 0;

  return (
    <header className="sticky top-0 z-40 bg-paper/95 backdrop-blur-md border-b border-border shadow-2xs">
      {/* 1. Clean Top Utility Bar */}
      <div className="hidden md:block bg-white border-b border-border/50">
        <div className="max-w-7xl mx-auto px-6 h-8 flex items-center justify-between gap-4 text-xs text-stone">
          <span className="text-charcoal/85 truncate">
            {announcementEnabled && announcementText
              ? announcementText
              : "Welcome to British Furniture!"}
          </span>
          <div className="flex items-center gap-5 shrink-0">
            <Link
              href="/contact"
              className="hover:text-burgundy transition-colors"
            >
              Store Location
            </Link>
            <span className="h-3 w-px bg-border" aria-hidden="true" />
            <Link
              href="/orders/track"
              className="hover:text-burgundy transition-colors"
            >
              Track Order
            </Link>
            {user && user.roleCode !== "CUSTOMER" && (
              <>
                <span className="h-3 w-px bg-border" aria-hidden="true" />
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1 font-semibold text-burgundy hover:underline"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin Console
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. Main Brand, Search & Clean Icon Actions Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-3 sm:gap-6 bg-white">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-1 rounded-lg border border-border bg-ivory text-charcoal hover:bg-linen transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link href="/" className="inline-flex items-center group shrink-0">
            <BrandLogo className="h-9 sm:h-12 w-auto transition-transform duration-200 group-hover:scale-[1.02]" />
            <span className="sr-only">British Furniture — Commercial &amp; Studio Home</span>
          </Link>
        </div>

        {/* Search Input with Live Thumbnail Suggestions */}
        <div ref={searchWrapRef} className="hidden md:block relative flex-1 max-w-xl mx-auto">
          <form onSubmit={handleSearchSubmit} className="flex" role="search">
            <label htmlFor="desktop-search" className="sr-only">
              Search furniture, chairs, desks, or SKUs
            </label>
            <input
              id="desktop-search"
              type="search"
              value={searchQuery}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              onChange={(e) => {
                const val = e.target.value;
                setSearchQuery(val);
                if (val.trim().length < 2) setSuggestions([]);
              }}
              placeholder="I'm looking for..."
              className="w-full rounded-l-xs border border-r-0 border-border bg-white px-4 py-2.5 text-sm text-charcoal placeholder:text-stone/65 focus:border-burgundy focus:outline-none transition-colors"
            />
            <button
              type="submit"
              aria-label="Search catalogue"
              className="bf-shine-surface rounded-r-xs bg-burgundy px-6 text-paper hover:bg-burgundy-dark transition-colors inline-flex items-center justify-center text-sm font-medium shrink-0"
            >
              Search
            </button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-paper border border-border rounded-2xl shadow-2xl z-50 overflow-hidden bf-animate-pop-in">
              <div className="px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-stone bg-linen/80 border-b border-border">
                Catalogue Matches
              </div>
              <ul className="divide-y divide-border/60">
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={() => setShowSuggestions(false)}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-linen/60 transition-colors"
                    >
                      <div className="w-11 h-11 rounded-lg bg-ivory border border-border p-1 shrink-0">
                        <ProductImage
                          src={item.images[0]?.url}
                          alt={item.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-charcoal truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-stone font-mono">
                          SKU: {item.sku}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-burgundy shrink-0 tabular-nums">
                        {formatGbp(item.pricePence)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={`/search?q=${encodeURIComponent(searchQuery.trim())}`}
                onClick={() => setShowSuggestions(false)}
                className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-burgundy bg-ivory border-t border-border hover:bg-linen transition-colors"
              >
                View all search results <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Wishlist, Basket, Account Outline Icons (Matching Reference Order) */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          <Link
            href="/wishlist"
            aria-label={`Wishlist (${wishlistCount} items)`}
            className="relative p-1.5 text-charcoal hover:text-burgundy transition-colors"
          >
            <Heart className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.45} />
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-burgundy text-paper text-[10px] font-bold flex items-center justify-center tabular-nums">
                {wishlistCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={openCartDrawer}
            aria-label={`Shopping basket (${cartCount} items)`}
            className="relative p-1.5 text-charcoal hover:text-burgundy transition-colors"
          >
            <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.45} />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-burgundy text-paper text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <Link
            href={user ? "/account" : "/account/login"}
            aria-label={user ? "My account" : "Sign in or register"}
            className="relative p-1.5 text-charcoal hover:text-burgundy transition-colors"
          >
            <User className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.45} />
            {user && (
              <span
                className="absolute top-1 right-1 w-2 h-2 rounded-full bg-sage ring-2 ring-white"
                aria-hidden="true"
              />
            )}
          </Link>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="md:hidden px-3 pb-2.5">
        <form onSubmit={handleSearchSubmit} className="flex" role="search">
          <label htmlFor="mobile-search" className="sr-only">
            Search products
          </label>
          <input
            id="mobile-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chairs, desks, bundles…"
            className="w-full rounded-l-xl border border-r-0 border-border bg-ivory px-3.5 py-2 text-sm text-charcoal focus:border-burgundy focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search"
            className="rounded-r-xl bg-burgundy px-3.5 text-paper"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* 4. Desktop Mega-Menu Navigation (Centered Crimson Bar) */}
      <nav
        ref={navRef}
        aria-label="Main navigation"
        className="hidden lg:block bg-burgundy text-paper"
        onMouseLeave={() => setOpenDesktopMenu(null)}
      >
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-center h-11 text-[13px] font-medium relative">
          <div className="flex items-center justify-center gap-5">
            <Link
              href="/"
              onMouseEnter={() => setOpenDesktopMenu(null)}
              onFocus={() => setOpenDesktopMenu(null)}
              className="px-3 py-2 rounded-md hover:bg-burgundy-dark transition-colors"
            >
              Home
            </Link>

            <Link
              href="/products"
              onMouseEnter={() => setOpenDesktopMenu("products")}
              onFocus={() => setOpenDesktopMenu("products")}
              onClick={() => setOpenDesktopMenu(null)}
              aria-haspopup="true"
              aria-expanded={openDesktopMenu === "products"}
              className="px-3 py-2 rounded-md hover:bg-burgundy-dark transition-colors inline-flex items-center gap-1"
            >
              Products
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-85 transition-transform duration-200 ${
                  openDesktopMenu === "products" ? "rotate-180" : ""
                }`}
              />
            </Link>

            <div
              onMouseEnter={() => setOpenDesktopMenu("services")}
              onFocus={() => setOpenDesktopMenu("services")}
              className="relative"
            >
              <Link
                href="/services"
                onClick={() => setOpenDesktopMenu(null)}
                aria-haspopup="true"
                aria-expanded={openDesktopMenu === "services"}
                className="px-3 py-2 rounded-md hover:bg-burgundy-dark transition-colors inline-flex items-center gap-1"
              >
                Services
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-85 transition-transform duration-200 ${
                    openDesktopMenu === "services" ? "rotate-180" : ""
                  }`}
                />
              </Link>
              {openDesktopMenu === "services" && (
                <div className="absolute left-0 top-full w-64 bg-paper text-charcoal border border-border rounded-b-2xl shadow-2xl py-2 z-50 bf-animate-pop-in">
                  <Link
                    href="/services"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    Workspace Services
                  </Link>
                  <Link
                    href="/services/install-calculator"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    Installation Estimator
                  </Link>
                  <Link
                    href="/contact?type=BESPOKE"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    Bespoke &amp; Special Orders
                  </Link>
                </div>
              )}
            </div>

            <div
              onMouseEnter={() => setOpenDesktopMenu("about")}
              onFocus={() => setOpenDesktopMenu("about")}
              className="relative"
            >
              <Link
                href="/about"
                onClick={() => setOpenDesktopMenu(null)}
                aria-haspopup="true"
                aria-expanded={openDesktopMenu === "about"}
                className="px-3 py-2 rounded-md hover:bg-burgundy-dark transition-colors inline-flex items-center gap-1"
              >
                About Us
                <ChevronDown
                  className={`w-3.5 h-3.5 opacity-85 transition-transform duration-200 ${
                    openDesktopMenu === "about" ? "rotate-180" : ""
                  }`}
                />
              </Link>
              {openDesktopMenu === "about" && (
                <div className="absolute left-0 top-full w-60 bg-paper text-charcoal border border-border rounded-b-2xl shadow-2xl py-2 z-50 bf-animate-pop-in">
                  <Link
                    href="/about"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    About British Furniture
                  </Link>
                  <Link
                    href="/delivery"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    Delivery &amp; Warranty
                  </Link>
                  <Link
                    href="/shipping"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    Shipping &amp; Lead Times
                  </Link>
                  <Link
                    href="/returns"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    Returns &amp; Refunds
                  </Link>
                  <Link
                    href="/faqs"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    FAQs
                  </Link>
                  <Link
                    href="/contact"
                    onClick={() => setOpenDesktopMenu(null)}
                    className="block px-4 py-2.5 text-sm hover:bg-linen hover:text-burgundy transition-colors"
                  >
                    Contact &amp; Showroom
                  </Link>
                </div>
              )}
            </div>
          </div>

          {openDesktopMenu === "products" && (
            <div className="absolute left-4 right-4 top-full bg-paper text-charcoal border border-border rounded-b-2xl shadow-2xl p-7 z-50 bf-animate-pop-in space-y-5">
              <div className="grid grid-cols-4 gap-6">
                {categories.map((cat) => (
                  <div key={cat.id} className="space-y-2.5">
                    <Link
                      href={`/categories/${cat.slug}`}
                      onClick={() => setOpenDesktopMenu(null)}
                      className="font-serif text-xl font-semibold text-burgundy hover:underline flex items-center justify-between border-b border-border pb-1.5"
                    >
                      <span>{cat.name}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <ul className="space-y-1.5">
                      {cat.children.slice(0, 8).map((sub) => (
                        <li key={sub.id}>
                          <Link
                            href={`/categories/${sub.slug}`}
                            onClick={() => setOpenDesktopMenu(null)}
                            className="text-xs text-stone hover:text-burgundy transition-colors"
                          >
                            {sub.name}
                          </Link>
                        </li>
                      ))}
                      {cat.children.length === 0 && (
                        <li>
                          <Link
                            href={`/categories/${cat.slug}`}
                            onClick={() => setOpenDesktopMenu(null)}
                            className="text-xs text-stone hover:text-burgundy transition-colors"
                          >
                            Browse all {cat.name}
                          </Link>
                        </li>
                      )}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-border/70 flex items-center justify-between text-xs">
                <span className="text-stone">
                  Commercial seating, soft seating, sit-stand desks &amp; workstation bundles
                </span>
                <Link
                  href="/products"
                  onClick={() => setOpenDesktopMenu(null)}
                  className="font-semibold text-burgundy hover:underline inline-flex items-center gap-1"
                >
                  Browse Full Catalogue <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* 5. Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-charcoal/55 backdrop-blur-[2px] bf-animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-[86vw] max-w-xs bg-paper h-full shadow-2xl flex flex-col overflow-y-auto bf-animate-slide-right">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-border bg-paper">
              <Link href="/" onClick={() => setMobileOpen(false)} className="inline-flex items-center">
                <BrandLogo className="h-8 w-auto" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg border border-border bg-paper text-charcoal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-1 flex-1">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Home
              </Link>
              <Link
                href="/products"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                All Furniture
              </Link>

              {categories.map((cat) => {
                const isExpanded = expandedMobileCat === cat.id;
                return (
                  <div key={cat.id} className="border-b border-border/50">
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/categories/${cat.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="flex-1 py-2.5 px-2 text-sm font-medium text-charcoal"
                      >
                        {cat.name}
                      </Link>
                      {cat.children.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMobileCat(isExpanded ? null : cat.id)
                          }
                          aria-label={`Expand ${cat.name}`}
                          className="p-2 text-stone"
                        >
                          <ChevronRight
                            className={`w-4 h-4 transition-transform ${
                              isExpanded ? "rotate-90" : ""
                            }`}
                          />
                        </button>
                      )}
                    </div>
                    {isExpanded && cat.children.length > 0 && (
                      <div className="pl-4 pb-2 space-y-1">
                        {cat.children.map((sub) => (
                          <Link
                            key={sub.id}
                            href={`/categories/${sub.slug}`}
                            onClick={() => setMobileOpen(false)}
                            className="block py-1.5 text-xs text-stone hover:text-burgundy"
                          >
                            {sub.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              <Link
                href="/services"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Workspace Services
              </Link>
              <Link
                href="/services/install-calculator"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Installation Calculator
              </Link>
              <Link
                href="/about"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                About Us
              </Link>
              <Link
                href="/delivery"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Delivery &amp; Warranty
              </Link>
              <Link
                href="/returns"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Returns &amp; Refunds
              </Link>
              <Link
                href="/faqs"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                FAQs
              </Link>
              <Link
                href="/contact"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Contact
              </Link>
              <Link
                href="/wishlist"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Saved Wishlist ({wishlistCount})
              </Link>
              <Link
                href="/cart"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal border-b border-border/50"
              >
                Shopping Basket ({cartCount})
              </Link>
              <Link
                href="/orders/track"
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-burgundy border-b border-border/50"
              >
                Track Order
              </Link>
              <Link
                href={user ? "/account" : "/account/login"}
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-2 text-sm font-medium text-charcoal"
              >
                {user ? "My Account" : "Sign In / Register"}
              </Link>
              {user && user.roleCode !== "CUSTOMER" && (
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2.5 px-2 text-sm font-semibold text-burgundy"
                >
                  Admin Console
                </Link>
              )}
            </div>

            <div className="p-4 border-t border-border bg-ivory text-xs text-stone space-y-1.5">
              <p className="font-semibold text-charcoal">Southampton Trade Desk</p>
              <p>{supportPhone}</p>
              <p>12 Shirley Road, Southampton SO15 3EU</p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
