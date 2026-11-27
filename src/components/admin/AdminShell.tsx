"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  ShoppingCart,
  Users,
  Percent,
  FileText,
  MessageSquare,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandElements";

interface AdminShellProps {
  user: {
    firstName: string;
    lastName: string;
    email: string;
    roleCode: string;
    roleName: string;
    permissions: string[];
  };
  children: React.ReactNode;
}

const NAV_GROUPS = [
  {
    group: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", perm: "dashboard:view", icon: LayoutDashboard },
    ],
  },
  {
    group: "Merchandising",
    items: [
      { href: "/admin/products", label: "Products", perm: "products:read", icon: Package },
      { href: "/admin/categories", label: "Categories", perm: "categories:read", icon: FolderTree },
      { href: "/admin/inventory", label: "Inventory", perm: "inventory:read", icon: Boxes },
    ],
  },
  {
    group: "Fulfilment & Care",
    items: [
      { href: "/admin/orders", label: "Orders & Returns", perm: "orders:read", icon: ShoppingCart },
      { href: "/admin/customers", label: "Customers", perm: "customers:read", icon: Users },
      { href: "/admin/enquiries", label: "Enquiries & List", perm: "enquiries:read", icon: MessageSquare },
    ],
  },
  {
    group: "Marketing & CMS",
    items: [
      { href: "/admin/promotions", label: "Promotions", perm: "promotions:read", icon: Percent },
      { href: "/admin/content", label: "CMS, Banners & Reviews", perm: "content:read", icon: FileText },
    ],
  },
  {
    group: "Governance",
    items: [
      { href: "/admin/staff", label: "Staff & Audit", perm: "staff:read", icon: ShieldCheck },
      { href: "/admin/settings", label: "Store Settings", perm: "settings:read", icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  "/admin": "Executive Overview",
  "/admin/products": "Product Catalogue",
  "/admin/categories": "Category Hierarchy",
  "/admin/inventory": "Inventory Control",
  "/admin/orders": "Orders, Returns & Fulfilment",
  "/admin/customers": "Customer Directory",
  "/admin/promotions": "Promotions & Coupons",
  "/admin/content": "CMS Pages, Banners & Reviews",
  "/admin/enquiries": "Enquiries & Mailing List",
  "/admin/staff": "Staff Roles & Audit Log",
  "/admin/settings": "Store Settings",
};

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => user.permissions.includes(i.perm)),
  })).filter((g) => g.items.length > 0);

  const pageTitle = ROUTE_TITLES[pathname] ?? "Operations Console";

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  function renderNav(onNavigate?: () => void) {
    return (
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Admin navigation">
        {visibleGroups.map((group) => (
          <div key={group.group}>
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-ivory/45">
              {group.group}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                      active
                        ? "bg-burgundy text-paper shadow-xs"
                        : "text-ivory/75 hover:bg-white/10 hover:text-paper"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F2EC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#171614] text-ivory flex-col shrink-0 border-r border-black/20">
        <div className="px-4 py-4 border-b border-white/10">
          <Link href="/admin" className="inline-flex flex-col items-start gap-2">
            <BrandLogo variant="plaque" className="h-9 w-auto" />
            <span className="block text-[10px] uppercase tracking-[0.2em] text-oak">
              Operations Console
            </span>
          </Link>
        </div>

        {renderNav()}

        <div className="p-4 border-t border-white/10 text-xs space-y-3 bg-black/20">
          <div>
            <p className="font-semibold text-paper">
              {user.firstName} {user.lastName}
            </p>
            <p className="text-[11px] text-oak">{user.roleName}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2 text-xs font-medium hover:bg-white/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation drawer"
        >
          <div
            className="fixed inset-0 bg-charcoal/65 backdrop-blur-[2px] bf-animate-fade-in"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 bg-[#171614] text-ivory h-full flex flex-col bf-animate-slide-right">
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <span className="font-serif text-lg font-bold text-paper">Operations Menu</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close admin menu"
                className="p-1.5 rounded-lg border border-white/15 text-paper"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNav(() => setSidebarOpen(false))}
            <div className="p-4 border-t border-white/10 text-xs">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2 text-xs font-medium hover:bg-white/10"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-md border-b border-border h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 rounded-xl border border-border bg-ivory"
            >
              <Menu className="w-4 h-4" />
            </button>
            <nav aria-label="Admin breadcrumb" className="flex items-center gap-1.5 text-xs truncate">
              <Link href="/admin" className="text-stone hover:text-burgundy font-medium">
                Admin
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-stone/60 shrink-0" />
              <span className="font-semibold text-charcoal truncate">{pageTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-block rounded-full bg-linen border border-border px-3 py-1 text-[11px] font-semibold text-charcoal">
              {user.roleName}
            </span>
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-burgundy/30 bg-burgundy-soft/40 px-3 py-1.5 text-xs font-semibold text-burgundy hover:bg-burgundy hover:text-paper transition-colors"
            >
              Storefront <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
