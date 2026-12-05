"use client";

import React, { useEffect, useState } from "react";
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
  ExternalLink,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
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

function HamburgerCrossIcon({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative flex h-4 w-5 flex-col items-center justify-center"
    >
      <span
        className={`block h-[2px] w-5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? "translate-y-[5px] rotate-45 bg-burgundy"
            : "translate-y-0 rotate-0 bg-charcoal"
        }`}
      />
      <span
        className={`my-[3px] block h-[2px] w-5 rounded-full bg-charcoal transition-all duration-200 ease-out ${
          open ? "scale-x-0 opacity-0" : "scale-x-100 opacity-100"
        }`}
      />
      <span
        className={`block h-[2px] w-5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? "-translate-y-[5px] -rotate-45 bg-burgundy"
            : "translate-y-0 rotate-0 bg-charcoal"
        }`}
      />
    </span>
  );
}

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => user.permissions.includes(i.perm)),
  })).filter((g) => g.items.length > 0);

  const pageTitle = ROUTE_TITLES[pathname] ?? "Operations Console";

  useEffect(() => {
    if (!sidebarOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSidebarOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  function renderNav(options?: { onNavigate?: () => void; compact?: boolean }) {
    const compact = options?.compact ?? false;
    return (
      <nav
        className="flex-1 px-3 py-4 space-y-5 overflow-y-auto"
        aria-label="Admin navigation"
      >
        {visibleGroups.map((group) => (
          <div key={group.group}>
            {!compact && (
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-ivory/45">
                {group.group}
              </p>
            )}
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
                    title={compact ? item.label : undefined}
                    onClick={options?.onNavigate}
                    className={`group flex items-center ${
                      compact ? "justify-center px-2" : "gap-3 px-3"
                    } py-2.5 rounded-xl text-xs font-medium transition-all duration-200 ${
                      active
                        ? "bg-burgundy text-paper shadow-sm"
                        : "text-ivory/75 hover:bg-white/10 hover:text-paper"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105" />
                    {!compact && <span className="truncate">{item.label}</span>}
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
    <div className="min-h-screen bg-[#F5F2EC] flex overflow-x-hidden">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex ${
          collapsed ? "w-20" : "w-64"
        } bg-[#171614] text-ivory flex-col shrink-0 border-r border-black/20 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}
      >
        <div
          className={`px-4 py-4 border-b border-white/10 flex items-center ${
            collapsed ? "justify-center" : "justify-between"
          } gap-2`}
        >
          {!collapsed && (
            <Link href="/admin" className="inline-flex flex-col items-start gap-2 min-w-0">
              <BrandLogo variant="plaque" className="h-9 w-auto" />
              <span className="block text-[10px] uppercase tracking-[0.2em] text-oak truncate">
                Operations Console
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-2 rounded-xl border border-white/10 text-ivory/75 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNav({ compact: collapsed })}

        <div className="p-4 border-t border-white/10 text-xs space-y-3 bg-black/20">
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-semibold text-paper truncate">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-[11px] text-oak truncate">{user.roleName}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Sign Out"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2 text-xs font-medium hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet Slide Drawer with Smooth Backdrop & Morphing Cross */}
      <div
        className={`fixed inset-0 z-50 lg:hidden flex transition-all duration-300 ${
          sidebarOpen ? "visible pointer-events-auto" : "invisible pointer-events-none"
        }`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!sidebarOpen}
        aria-label="Admin navigation drawer"
      >
        <div
          className={`fixed inset-0 bg-charcoal/70 backdrop-blur-[2px] transition-opacity duration-300 ease-out ${
            sidebarOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          className={`relative w-72 max-w-[85vw] bg-[#171614] text-ivory h-full flex flex-col shadow-2xl border-r border-white/10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
            <Link
              href="/admin"
              onClick={() => setSidebarOpen(false)}
              className="inline-flex flex-col items-start gap-1.5"
            >
              <BrandLogo variant="plaque" className="h-8 w-auto" />
              <span className="text-[10px] uppercase tracking-[0.18em] text-oak">
                Operations Console
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close admin menu"
              className="group p-2 rounded-xl border border-white/15 bg-white/5 text-paper hover:bg-burgundy hover:border-burgundy transition-all duration-200 cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="relative flex h-4 w-4 items-center justify-center transition-transform duration-300 group-hover:rotate-90"
              >
                <span className="absolute h-[2px] w-4 rotate-45 rounded-full bg-current" />
                <span className="absolute h-[2px] w-4 -rotate-45 rounded-full bg-current" />
              </span>
            </button>
          </div>

          {renderNav({ onNavigate: () => setSidebarOpen(false) })}

          <div className="p-4 border-t border-white/10 text-xs space-y-3 bg-black/25">
            <div className="min-w-0">
              <p className="font-semibold text-paper truncate">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-[11px] text-oak truncate">{user.roleName}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2.5 text-xs font-medium hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </aside>
      </div>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-md border-b border-border h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? "Close admin menu" : "Open admin menu"}
              className={`lg:hidden p-2.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                sidebarOpen
                  ? "border-burgundy/40 bg-burgundy-soft/50"
                  : "border-border bg-ivory hover:border-burgundy/40"
              }`}
            >
              <HamburgerCrossIcon open={sidebarOpen} />
            </button>

            <nav
              aria-label="Admin breadcrumb"
              className="flex items-center gap-1.5 text-xs min-w-0"
            >
              <Link
                href="/admin"
                className="text-stone hover:text-burgundy font-medium shrink-0"
              >
                Admin
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-stone/60 shrink-0" />
              <span className="font-semibold text-charcoal truncate">
                {pageTitle}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden sm:inline-block rounded-full bg-linen border border-border px-3 py-1 text-[11px] font-semibold text-charcoal">
              {user.roleName}
            </span>
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-burgundy/30 bg-burgundy-soft/40 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-burgundy hover:bg-burgundy hover:text-paper transition-colors"
            >
              <span className="hidden sm:inline">Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
