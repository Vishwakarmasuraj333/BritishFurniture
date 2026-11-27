"use client";

import React, { useEffect, useState } from "react";
import { Plus, Tag } from "lucide-react";
import { formatGbp } from "@/lib/money";

interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  value: number;
  minOrderPence: number;
  redemptionCount: number;
  isActive: boolean;
  isNewsletterPromo: boolean;
}

export default function AdminPromotionsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">("PERCENTAGE");
  const [value, setValue] = useState("15");
  const [minOrderGbp, setMinOrderGbp] = useState("100");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/admin/promotions", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setCoupons(json.data.coupons);
  }

  useEffect(() => {
    fetch("/api/v1/admin/promotions", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setCoupons(json.data.coupons);
      });
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const parsedValue =
      discountType === "PERCENTAGE"
        ? Number(value)
        : Math.round(Number(value) * 100);
    const res = await fetch("/api/v1/admin/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        description,
        discountType,
        value: parsedValue,
        minOrderPence: Math.round(Number(minOrderGbp) * 100),
        isActive: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) setErr(json.error?.message ?? "Failed to create coupon.");
    else {
      setMsg(`Created promotion "${json.data.coupon.code}".`);
      setCode("");
      setDescription("");
      await load();
    }
  }

  async function toggle(c: CouponRow) {
    await fetch("/api/v1/admin/promotions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
    });
    await load();
  }

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-charcoal">Promotions &amp; Coupons</h1>
        <p className="text-xs text-stone mt-0.5">
          All percentage, fixed-amount, and minimum-spend rules are validated strictly on the server.
        </p>
      </div>

      {msg && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{msg}</p>}
      {err && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-900">{err}</p>}

      <form onSubmit={handleCreate} className="bg-paper border border-border rounded-2xl p-6 space-y-4 shadow-2xs">
        <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
          <Tag className="w-4 h-4 text-burgundy" /> Create Promotional Code
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium mb-1">Coupon Code *</label>
            <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="SPRING15" className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm font-mono uppercase" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Type</label>
            <select value={discountType} onChange={(e) => setDiscountType(e.target.value as never)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED_AMOUNT">Fixed Amount (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{discountType === "PERCENTAGE" ? "Percent (%)" : "Amount (£)"}</label>
            <input type="number" min="1" required value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Min Order (£)</label>
            <input type="number" min="0" required value={minOrderGbp} onChange={(e) => setMinOrderGbp(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
          </div>
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-burgundy text-paper px-4 py-2.5 text-xs font-semibold hover:bg-burgundy-dark">
            <Plus className="w-4 h-4" /> Create Coupon
          </button>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Description (Optional)</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Displayed on storefront promotions strip when active" className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
        </div>
      </form>

      <div className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-linen/70 border-b border-border text-stone">
            <tr>
              <th className="py-3.5 px-4">Code</th>
              <th className="py-3.5 px-4">Discount</th>
              <th className="py-3.5 px-4">Min Order</th>
              <th className="py-3.5 px-4">Redemptions</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {coupons.map((c) => (
              <tr key={c.id} className="hover:bg-ivory/70">
                <td className="py-3 px-4">
                  <span className="font-mono font-bold text-burgundy">{c.code}</span>
                  {c.description && <p className="text-[11px] text-stone mt-0.5">{c.description}</p>}
                </td>
                <td className="py-3 px-4 font-semibold tabular-nums">{c.discountType === "PERCENTAGE" ? `${c.value}%` : formatGbp(c.value)}</td>
                <td className="py-3 px-4 tabular-nums">{formatGbp(c.minOrderPence)}</td>
                <td className="py-3 px-4 tabular-nums">{c.redemptionCount}</td>
                <td className="py-3 px-4">
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold ${c.isActive ? "bg-green-50 text-sage" : "bg-linen text-stone"}`}>
                    {c.isActive ? "Active" : "Paused"}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <button type="button" onClick={() => void toggle(c)} className="text-burgundy hover:underline font-semibold">
                    {c.isActive ? "Pause" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
