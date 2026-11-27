"use client";

import React, { useEffect, useState } from "react";
import { formatGbp } from "@/lib/money";

interface CustomerRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  companyName: string | null;
  status: string;
  createdAt: string;
  _count: { orders: number; addresses: number };
  orders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalPence: number;
    createdAt: string;
  }>;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load(qOverride?: string) {
    const q = qOverride ?? search;
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    const res = await fetch(`/api/v1/admin/customers${qs}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setCustomers(json.data.customers);
  }

  useEffect(() => {
    fetch("/api/v1/admin/customers", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setCustomers(json.data.customers);
      });
  }, []);

  async function toggleStatus(c: CustomerRow) {
    const next = c.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const res = await fetch("/api/v1/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerId: c.id, status: next }),
    });
    if (res.ok) {
      setMsg(`Updated ${c.email} to ${next}.`);
      await load();
    }
  }

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-charcoal">Customer Directory</h1>
        <p className="text-xs text-stone mt-0.5">
          Registered retail and commercial trade accounts (credentials and tokens are never exposed).
        </p>
      </div>
      {msg && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{msg}</p>}

      <div className="bg-paper border border-border rounded-2xl p-4 flex flex-wrap gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by customer name or email…"
          className="flex-1 min-w-[220px] max-w-md rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs"
        />
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl bg-charcoal text-ivory px-4 py-2 text-xs font-semibold hover:bg-burgundy transition-colors"
        >
          Search
        </button>
      </div>

      <div className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-linen/70 border-b border-border text-stone">
            <tr>
              <th className="py-3.5 px-4">Customer</th>
              <th className="py-3.5 px-4">Email</th>
              <th className="py-3.5 px-4">Company</th>
              <th className="py-3.5 px-4">Orders</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {customers.map((c) => (
              <React.Fragment key={c.id}>
                <tr className="hover:bg-ivory/70">
                  <td className="py-3 px-4 font-medium text-charcoal">{c.firstName} {c.lastName}</td>
                  <td className="py-3 px-4">{c.email}</td>
                  <td className="py-3 px-4 text-stone">{c.companyName ?? "—"}</td>
                  <td className="py-3 px-4 tabular-nums">{c._count.orders}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold ${c.status === "ACTIVE" ? "bg-green-50 text-sage" : "bg-red-50 text-burgundy"}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                    {c.orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                        className="text-charcoal hover:text-burgundy font-semibold"
                      >
                        {expandedId === c.id ? "Hide Orders" : "View Orders"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void toggleStatus(c)}
                      className="text-burgundy font-semibold hover:underline"
                    >
                      {c.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                    </button>
                  </td>
                </tr>
                {expandedId === c.id && (
                  <tr className="bg-ivory/70">
                    <td colSpan={6} className="px-6 py-3.5">
                      <p className="font-semibold mb-2 text-stone">Recent Orders for {c.email}</p>
                      <ul className="space-y-1.5">
                        {c.orders.map((ord) => (
                          <li key={ord.id} className="flex justify-between max-w-xl">
                            <span className="font-mono font-semibold text-burgundy">{ord.orderNumber}</span>
                            <span>{ord.status} ({ord.paymentStatus})</span>
                            <span className="font-semibold tabular-nums">{formatGbp(ord.totalPence)}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
