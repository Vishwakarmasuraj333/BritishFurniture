"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PackageSearch, ArrowRight } from "lucide-react";

export default function TrackOrderPage() {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/v1/orders?orderNumber=${encodeURIComponent(orderNumber.trim())}&email=${encodeURIComponent(email.trim())}`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Order not found.");
        return;
      }
      router.push(
        `/orders/${json.data.order.orderNumber}?email=${encodeURIComponent(email.trim())}`
      );
    } catch {
      setError("Network error looking up order.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-14 bf-animate-fade-in">
      <div className="bg-paper border border-border rounded-3xl p-8 sm:p-10 shadow-xs space-y-6">
        <div className="w-12 h-12 rounded-2xl bg-burgundy-soft text-burgundy flex items-center justify-center">
          <PackageSearch className="w-6 h-6" />
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold mb-1">
            Dispatch &amp; Fulfilment
          </p>
          <h1 className="font-serif text-3xl font-semibold text-charcoal">
            Track Your Order
          </h1>
          <p className="text-sm text-stone mt-1.5 leading-relaxed">
            Enter your British Furniture order reference and the email address used at checkout.
          </p>
        </div>

        <form onSubmit={handleLookup} className="space-y-4">
          <div>
            <label htmlFor="track-order-num" className="block text-xs font-medium mb-1.5">
              Order Reference
            </label>
            <input
              id="track-order-num"
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. BF-20261126-AB12CD"
              className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm font-mono uppercase focus:bg-paper focus:border-burgundy focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="track-email" className="block text-xs font-medium mb-1.5">
              Email Address
            </label>
            <input
              id="track-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.co.uk"
              className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-burgundy font-medium">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy text-paper py-3 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50"
          >
            {loading ? "Locating Order…" : "View Order Status"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
