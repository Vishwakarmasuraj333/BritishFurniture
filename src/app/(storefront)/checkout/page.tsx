"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, AlertCircle, Lock, Truck } from "lucide-react";
import { formatGbp } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";
import { ProductImage } from "@/components/ui/ProductImage";

export default function CheckoutPage() {
  const router = useRouter();
  const { user, cart, isLoadingCart, refreshCart, notify } = useStore();

  const [deliveryMethod, setDeliveryMethod] = useState<
    "standard" | "express" | "white_glove"
  >("standard");
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [county, setCounty] = useState("");
  const [postcode, setPostcode] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const simulateOutcome = "success" as const;
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<
    Array<{
      id: string;
      recipientName: string;
      company: string | null;
      line1: string;
      line2: string | null;
      city: string;
      county: string | null;
      postcode: string;
      phone: string | null;
    }>
  >([]);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `chk-${Date.now()}-${Math.random()}`
  );

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => {
      setCustomerName((prev) => prev || `${user.firstName} ${user.lastName}`.trim());
      setEmail((prev) => prev || user.email);
      setPhone((prev) => prev || user.phone || "");
      setCompany((prev) => prev || user.companyName || "");
    }, 0);
    fetch("/api/v1/customers/addresses", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.success) setSavedAddresses(j.data.addresses ?? []);
      })
      .catch(() => undefined);
    return () => clearTimeout(t);
  }, [user]);

  useEffect(() => {
    void refreshCart(deliveryMethod);
  }, [deliveryMethod, refreshCart]);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          email,
          phone,
          deliveryMethod,
          shippingAddress: {
            recipientName: customerName,
            company,
            line1,
            line2,
            city,
            county,
            postcode,
            country: "United Kingdom",
            phone,
          },
          billingSameAsShipping: true,
          customerNotes,
          idempotencyKey,
          simulateOutcome,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Checkout could not be completed.");
        return;
      }

      const order = json.data.order;
      await refreshCart();

      if (order.paymentStatus === "FAILED") {
        notify(
          "Payment was declined. Your order has been saved so you can retry payment without duplicating it.",
          "error"
        );
      } else {
        notify(`Order ${order.orderNumber} created.`, "success");
      }

      router.push(
        `/orders/${order.orderNumber}?email=${encodeURIComponent(order.guestEmail)}`
      );
    } catch {
      setErrorMsg("Network error during checkout. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoadingCart) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-stone">
        Preparing checkout…
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-paper border border-border rounded-3xl p-10">
          <h1 className="font-serif text-3xl font-semibold mb-2">
            No items in basket
          </h1>
          <p className="text-sm text-stone mb-6">
            Add furniture to your basket before proceeding to checkout.
          </p>
          <Link
            href="/products"
            className="inline-block rounded-xl bg-burgundy text-paper px-6 py-3 text-sm font-semibold"
          >
            Browse Catalogue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 bf-animate-fade-in">
      <div className="mb-8 border-b border-border pb-6">
        <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold mb-1.5">
          Protected Order Submission
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-charcoal">
          Secure Checkout
        </h1>
        <p className="text-sm text-stone mt-1">
          All GBP totals, promotional codes, and inventory reservations are verified atomically on the server.
        </p>
      </div>

      {/* Environment Payment Status Notice */}
      <div className="mb-8 rounded-2xl border border-burgundy/25 bg-burgundy-soft/45 p-4 sm:p-5 flex items-start gap-3 text-sm">
        <AlertCircle className="w-5 h-5 text-burgundy shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-charcoal">
            Test Payment Mode Active
          </p>
          <p className="text-xs text-stone mt-1 leading-relaxed">
            Live Stripe UK card processing is not enabled on this environment. Orders placed here are recorded as verified test transactions—no live card is charged and card numbers are never collected or stored.
          </p>
        </div>
      </div>

        <form
          onSubmit={handleCheckout}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Contact */}
            <section className="bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-burgundy text-paper text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h2 className="font-serif text-2xl font-semibold text-charcoal">
                  Contact Information
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="chk-name" className="block text-xs font-medium mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="chk-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="chk-email" className="block text-xs font-medium mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-medium mb-1.5">
                    Contact Telephone *
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="chk-company" className="block text-xs font-medium mb-1.5">
                    Company / Practice (Optional)
                  </label>
                  <input
                    id="chk-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* 2. Delivery Address */}
            <section className="bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-burgundy text-paper text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <h2 className="font-serif text-2xl font-semibold text-charcoal">
                    UK Delivery Address
                  </h2>
                </div>
                {savedAddresses.length > 0 && (
                  <select
                    aria-label="Choose saved delivery address"
                    defaultValue=""
                    onChange={(e) => {
                      const addr = savedAddresses.find((a) => a.id === e.target.value);
                      if (!addr) return;
                      setCustomerName(addr.recipientName);
                      setCompany(addr.company ?? "");
                      setLine1(addr.line1);
                      setLine2(addr.line2 ?? "");
                      setCity(addr.city);
                      setCounty(addr.county ?? "");
                      setPostcode(addr.postcode);
                      if (addr.phone) setPhone(addr.phone);
                    }}
                    className="rounded-xl border border-border bg-ivory px-3 py-2 text-xs font-medium"
                  >
                    <option value="">Use a saved address…</option>
                    {savedAddresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.recipientName} — {a.line1}, {a.postcode}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="chk-line1" className="block text-xs font-medium mb-1.5">
                    Address Line 1 *
                  </label>
                  <input
                    id="chk-line1"
                    type="text"
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="Street address or building name"
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="chk-line2" className="block text-xs font-medium mb-1.5">
                    Address Line 2 (Optional)
                  </label>
                  <input
                    id="chk-line2"
                    type="text"
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="chk-city" className="block text-xs font-medium mb-1.5">
                      Town / City *
                    </label>
                    <input
                      id="chk-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-county" className="block text-xs font-medium mb-1.5">
                      County
                    </label>
                    <input
                      id="chk-county"
                      type="text"
                      value={county}
                      onChange={(e) => setCounty(e.target.value)}
                      className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-postcode" className="block text-xs font-medium mb-1.5">
                      UK Postcode *
                    </label>
                    <input
                      id="chk-postcode"
                      type="text"
                      required
                      value={postcode}
                      onChange={(e) => setPostcode(e.target.value)}
                      placeholder="SO15 3EU"
                      className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm uppercase focus:bg-paper focus:border-burgundy focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Delivery Method */}
            <section className="bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-burgundy text-paper text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <h2 className="font-serif text-2xl font-semibold text-charcoal flex items-center gap-2">
                  <Truck className="w-5 h-5 text-burgundy" />
                  Delivery Method
                </h2>
              </div>
              <div className="space-y-3">
                {[
                  {
                    id: "standard" as const,
                    title: "Standard UK Mainland Delivery",
                    desc: "Kerbside / ground floor (3–5 working days). Free over £250.",
                    price: cart.subtotalPence - cart.discountPence >= 25000 ? "Free" : "£19.95",
                  },
                  {
                    id: "express" as const,
                    title: "Next-Day Priority Courier",
                    desc: "Next working day on in-stock items ordered before 2pm.",
                    price: "£39.95",
                  },
                  {
                    id: "white_glove" as const,
                    title: "Two-Person Room-of-Choice & Assembly",
                    desc: "Delivered to your room, assembled, packaging removed.",
                    price: "£89.00",
                  },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-start justify-between gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${deliveryMethod === opt.id
                      ? "border-burgundy bg-burgundy-soft/40"
                      : "border-border bg-ivory/60 hover:bg-linen/50"
                      }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="deliveryMethod"
                        checked={deliveryMethod === opt.id}
                        onChange={() => setDeliveryMethod(opt.id)}
                        className="mt-1 text-burgundy"
                      />
                      <div>
                        <p className="text-sm font-semibold text-charcoal">{opt.title}</p>
                        <p className="text-xs text-stone mt-0.5">{opt.desc}</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-charcoal shrink-0 tabular-nums">
                      {opt.price}
                    </span>
                  </label>
                ))}
              </div>
            </section>

            {/* 4. Payment & Delivery Notes */}
            <section className="bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-burgundy text-paper text-xs font-bold flex items-center justify-center">
                  4
                </span>
                <h2 className="font-serif text-2xl font-semibold text-charcoal flex items-center gap-2">
                  <Lock className="w-5 h-5 text-burgundy" />
                  Payment &amp; Access Notes
                </h2>
              </div>

              <div className="rounded-2xl border border-border bg-ivory p-4 text-xs text-stone leading-relaxed">
                Test order verification active: inventory reservations, coupon discounts, and UK VAT calculations run on the server without charging a live payment card.
              </div>

              <div>
                <label htmlFor="chk-notes" className="block text-xs font-medium mb-1.5">
                  Delivery / Access Notes (Optional)
                </label>
                <textarea
                  id="chk-notes"
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Loading bay hours, lift access, floor number…"
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                />
              </div>
            </section>
          </div>

          {/* Order Review Summary */}
          <aside className="lg:col-span-5 bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-5 sticky top-28 shadow-xs">
            <h2 className="font-serif text-2xl font-semibold text-charcoal">
              Order Review
            </h2>

            <ul className="divide-y divide-border text-sm max-h-80 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <li key={item.id} className="py-3.5 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl bg-ivory border border-border p-1.5 shrink-0">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.productName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-charcoal truncate">{item.productName}</p>
                    {item.variantName && (
                      <p className="text-xs text-stone truncate">{item.variantName}</p>
                    )}
                    <p className="text-xs text-stone">Qty: {item.quantity}</p>
                  </div>
                  <span className="font-semibold text-charcoal shrink-0 tabular-nums">
                    {formatGbp(item.lineTotalPence)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="space-y-2.5 text-sm border-t border-border pt-4">
              <div className="flex justify-between">
                <dt className="text-stone">Subtotal</dt>
                <dd className="tabular-nums">{formatGbp(cart.subtotalPence)}</dd>
              </div>
              {cart.discountPence > 0 && (
                <div className="flex justify-between text-sage font-medium">
                  <dt>Discount ({cart.coupon?.code})</dt>
                  <dd className="tabular-nums">−{formatGbp(cart.discountPence)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-stone">{cart.deliveryMethod.name}</dt>
                <dd className="tabular-nums">
                  {cart.deliveryPence === 0 ? "Free" : formatGbp(cart.deliveryPence)}
                </dd>
              </div>
              <div className="flex justify-between text-xs text-stone">
                <dt>Included UK VAT (20%)</dt>
                <dd className="tabular-nums">{formatGbp(cart.taxPence)}</dd>
              </div>
              <div className="flex justify-between text-lg font-semibold text-charcoal border-t border-border pt-3">
                <dt>Total Due</dt>
                <dd className="tabular-nums">{formatGbp(cart.totalPence)}</dd>
              </div>
            </dl>

            {errorMsg && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-900 font-medium"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || cart.hasStockIssue}
              className="w-full rounded-xl bg-burgundy text-paper py-3.5 px-5 text-sm font-semibold hover:bg-burgundy-dark transition-colors disabled:opacity-50 shadow-sm"
            >
              {submitting
                ? "Processing Order…"
                : `Place Test Order (${formatGbp(cart.totalPence)})`}
            </button>

            <p className="text-[11px] text-stone flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sage" />
              Server-calculated GBP totals &amp; idempotent order protection
            </p>
          </aside>
        </form>
      </div>
      );
}
