"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  PoundSterling,
  ShoppingCart,
  MessageSquare,
  RotateCcw,
  BarChart3,
  Boxes,
} from "lucide-react";
import { formatGbp } from "@/lib/money";

interface DashboardPayload {
  kpis: {
    grossPaidOrderValuePence: number;
    totalRefundedPence: number;
    netRevenuePence: number;
    paidOrderCount: number;
    revenueRule: string;
    pendingEnquiriesCount: number;
    pendingReturnsCount: number;
    pendingReviewsCount: number;
    lowStockCount: number;
  };
  ordersByStatus: Array<{ status: string; count: number }>;
  dailyRevenueSeries: Array<{
    date: string;
    label: string;
    revenuePence: number;
    orders: number;
  }>;
  categoryRevenue: Array<{ name: string; revenuePence: number; units: number }>;
  stockHealth: { healthy: number; low: number; outOfStock: number };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    status: string;
    paymentStatus: string;
    totalPence: number;
    createdAt: string;
  }>;
  lowStockItems: Array<{
    id: string;
    productName: string;
    sku: string;
    variantName: string | null;
    availableStock: number;
    lowStockThreshold: number;
  }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actor: { firstName: string; lastName: string } | null;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/admin/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setData(j.data);
        else setError(j.error?.message ?? "Unable to load metrics.");
      })
      .catch(() => setError("Network error loading dashboard."));
  }, []);

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-900">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-linen rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-paper border border-border rounded-2xl" />
          ))}
        </div>
        <div className="h-72 bg-paper border border-border rounded-2xl" />
      </div>
    );
  }

  const maxDayRev = Math.max(
    1,
    ...data.dailyRevenueSeries.map((d) => d.revenuePence)
  );
  const totalOrdersCount = data.ordersByStatus.reduce((s, r) => s + r.count, 0);
  const totalStockCount =
    data.stockHealth.healthy + data.stockHealth.low + data.stockHealth.outOfStock;

  return (
    <div className="space-y-8 bf-animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-burgundy font-semibold">
            Live PostgreSQL Telemetry
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal mt-0.5">
            Executive Overview
          </h1>
          <p className="text-xs text-stone mt-1">{data.kpis.revenueRule}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/products"
            className="rounded-xl border border-border bg-paper px-3.5 py-2 text-xs font-semibold hover:bg-linen"
          >
            Manage Products
          </Link>
          <Link
            href="/admin/orders"
            className="rounded-xl bg-burgundy text-paper px-3.5 py-2 text-xs font-semibold hover:bg-burgundy-dark"
          >
            Fulfil Orders
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-paper border border-border rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-stone">
            <span>Net Revenue</span>
            <PoundSterling className="w-4 h-4 text-burgundy" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-charcoal mt-2 tabular-nums">
            {formatGbp(data.kpis.netRevenuePence)}
          </p>
          <p className="text-[11px] text-stone mt-1 tabular-nums">
            Gross: {formatGbp(data.kpis.grossPaidOrderValuePence)} · Refunds:{" "}
            {formatGbp(data.kpis.totalRefundedPence)}
          </p>
        </div>

        <div className="bg-paper border border-border rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-stone">
            <span>Settled Orders</span>
            <ShoppingCart className="w-4 h-4 text-burgundy" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-charcoal mt-2 tabular-nums">
            {data.kpis.paidOrderCount}
          </p>
          <p className="text-[11px] text-stone mt-1">
            Total orders recorded: {totalOrdersCount}
          </p>
        </div>

        <div className="bg-paper border border-border rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-stone">
            <span>Low &amp; Zero Stock</span>
            <AlertTriangle className="w-4 h-4 text-burgundy" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-charcoal mt-2 tabular-nums">
            {data.kpis.lowStockCount}
          </p>
          <Link href="/admin/inventory" className="text-[11px] font-semibold text-burgundy hover:underline mt-1 inline-block">
            Inspect Stock Levels →
          </Link>
        </div>

        <div className="bg-paper border border-border rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-stone">
            <span>Action Queue</span>
            <MessageSquare className="w-4 h-4 text-burgundy" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-charcoal mt-2 tabular-nums">
            {data.kpis.pendingEnquiriesCount} / {data.kpis.pendingReturnsCount}
          </p>
          <p className="text-[11px] text-stone mt-1">
            Open Enquiries / Pending Returns · Reviews: {data.kpis.pendingReviewsCount}
          </p>
        </div>
      </div>

      {/* Real Database-Derived Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Settled Revenue Bar Chart */}
        <section className="lg:col-span-7 min-w-0 bg-paper border border-border rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-burgundy shrink-0" />
                7-Day Settled Order Revenue (GBP)
              </h2>
              <p className="text-[11px] text-stone">
                Aggregated directly from settled non-cancelled database orders.
              </p>
            </div>
          </div>

          <div className="h-48 flex items-end gap-1.5 sm:gap-4 pt-6 border-b border-border pb-2">
            {data.dailyRevenueSeries.map((day) => {
              const heightPct =
                day.revenuePence === 0
                  ? 4
                  : Math.max(10, Math.round((day.revenuePence / maxDayRev) * 100));
              return (
                <div key={day.date} className="flex-1 min-w-0 flex flex-col items-center gap-2 h-full justify-end group relative">
                  <span className="text-[10px] font-mono text-stone opacity-0 group-hover:opacity-100 transition-opacity tabular-nums pointer-events-none whitespace-nowrap">
                    {formatGbp(day.revenuePence)}
                  </span>
                  <div
                    className={`w-full max-w-[44px] rounded-t-lg transition-all ${day.revenuePence > 0 ? "bg-burgundy hover:bg-burgundy-dark" : "bg-linen"
                      }`}
                    style={{ height: `${heightPct}%` }}
                    title={`${day.label}: ${formatGbp(day.revenuePence)} (${day.orders} orders)`}
                  />
                  <span className="text-[9px] sm:text-[10px] text-stone truncate max-w-full">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Order Status & Stock Health Distributions */}
        <section className="lg:col-span-5 min-w-0 bg-paper border border-border rounded-2xl p-4 sm:p-6 space-y-6">
          <div>
            <h2 className="font-serif text-xl font-semibold mb-3">Orders by Status</h2>
            {data.ordersByStatus.length === 0 ? (
              <p className="text-xs text-stone">No orders recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.ordersByStatus.map((row) => {
                  const pct =
                    totalOrdersCount > 0
                      ? Math.round((row.count / totalOrdersCount) * 100)
                      : 0;
                  return (
                    <div key={row.status} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-charcoal">{row.status.replace("_", " ")}</span>
                        <span className="font-mono text-stone tabular-nums">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-linen overflow-hidden">
                        <div className="h-full bg-charcoal rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-border">
            <h3 className="font-serif text-lg font-semibold mb-3 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-burgundy" />
              Published Inventory Health ({totalStockCount} SKUs)
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-ivory border border-border p-3">
                <p className="font-serif text-2xl font-semibold text-sage tabular-nums">
                  {data.stockHealth.healthy}
                </p>
                <p className="text-[11px] text-stone">Healthy</p>
              </div>
              <div className="rounded-xl bg-ivory border border-border p-3">
                <p className="font-serif text-2xl font-semibold text-oak-dark tabular-nums">
                  {data.stockHealth.low}
                </p>
                <p className="text-[11px] text-stone">Low Stock</p>
              </div>
              <div className="rounded-xl bg-ivory border border-border p-3">
                <p className="font-serif text-2xl font-semibold text-burgundy tabular-nums">
                  {data.stockHealth.outOfStock}
                </p>
                <p className="text-[11px] text-stone">Out of Stock</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Category Revenue & Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 min-w-0 bg-paper border border-border rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-semibold">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs font-semibold text-burgundy hover:underline">
              All Orders →
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="text-sm text-stone py-4">No orders have been placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-stone">
                  <tr>
                    <th className="py-2.5 pr-3">Order</th>
                    <th className="py-2.5 pr-3">Customer</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-burgundy">{o.orderNumber}</td>
                      <td className="py-2.5 pr-3">{o.customerName}</td>
                      <td className="py-2.5 pr-3">{o.status}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">{formatGbp(o.totalPence)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 min-w-0 bg-paper border border-border rounded-2xl p-4 sm:p-6 space-y-5">
          <div>
            <h2 className="font-serif text-xl font-semibold mb-3">Low Stock SKUs</h2>
            {data.lowStockItems.length === 0 ? (
              <p className="text-sm text-stone py-2">All published SKUs are above low-stock thresholds.</p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {data.lowStockItems.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-charcoal truncate">{item.productName}</p>
                      <p className="font-mono text-[11px] text-stone">{item.sku}</p>
                    </div>
                    <span className="rounded-lg bg-burgundy-soft text-burgundy font-semibold px-2.5 py-1 shrink-0 tabular-nums">
                      {item.availableStock} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {data.categoryRevenue.length > 0 && (
            <div className="pt-4 border-t border-border">
              <h3 className="font-serif text-lg font-semibold mb-2">Sales by Category</h3>
              <ul className="space-y-1.5 text-xs">
                {data.categoryRevenue.map((cat) => (
                  <li key={cat.name} className="flex justify-between">
                    <span className="text-stone">{cat.name} ({cat.units} units)</span>
                    <span className="font-semibold text-charcoal tabular-nums">{formatGbp(cat.revenuePence)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Audit Activity */}
      <section className="bg-paper border border-border rounded-2xl p-4 sm:p-6">
        <h2 className="font-serif text-xl font-semibold mb-3 flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-burgundy shrink-0" /> Recent Administrative Activity
        </h2>
        {data.recentAuditLogs.length === 0 ? (
          <p className="text-sm text-stone">No administrative activity logged yet.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {data.recentAuditLogs.map((log) => (
              <li key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                <span className="break-words min-w-0">
                  <strong className="text-charcoal">{log.action}</strong> on {log.entityType}
                  {log.actor ? ` by ${log.actor.firstName} ${log.actor.lastName}` : ""}
                </span>
                <span className="text-stone shrink-0 text-[11px] sm:text-xs">
                  {new Date(log.createdAt).toLocaleString("en-GB")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
