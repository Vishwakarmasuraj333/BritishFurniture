"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Truck, RefreshCw, Package } from "lucide-react";
import { formatGbp } from "@/lib/money";
import { useStore } from "@/components/providers/StoreProvider";

interface OrderDetail {
  id: string;
  orderNumber: string;
  guestEmail: string;
  customerName: string;
  status: string;
  paymentStatus: string;
  subtotalPence: number;
  discountPence: number;
  deliveryPence: number;
  taxPence: number;
  totalPence: number;
  deliveryMethodName: string;
  shippingAddress: {
    recipientName?: string;
    line1?: string;
    city?: string;
    postcode?: string;
  };
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    sku: string;
    variantName: string | null;
    quantity: number;
    lineTotalPence: number;
  }>;
  payments: Array<{
    id: string;
    provider: string;
    status: string;
    isTestTransaction: boolean;
    failureReason: string | null;
  }>;
  shipments: Array<{
    id: string;
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
    dispatchedAt: string;
  }>;
  statusHistory: Array<{
    id: string;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
  returnRequests?: Array<{
    id: string;
    reason: string;
    status: string;
    adminNotes: string | null;
    createdAt: string;
  }>;
}

const PROGRESS_STEPS = ["CONFIRMED", "PROCESSING", "DISPATCHED", "DELIVERED"];

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const sp = useSearchParams();
  const emailParam = sp.get("email") ?? "";
  const { user, notify } = useStore();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const qs = emailParam ? `?email=${encodeURIComponent(emailParam)}` : "";
      const res = await fetch(`/api/v1/orders/${params.id}${qs}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to load order.");
      } else {
        setOrder(json.data.order);
        setError(null);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id, emailParam]);

  useEffect(() => {
    let active = true;
    const qs = emailParam ? `?email=${encodeURIComponent(emailParam)}` : "";
    fetch(`/api/v1/orders/${params.id}${qs}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) setError(json.error?.message ?? "Unable to load order.");
        else {
          setOrder(json.data.order);
          setError(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id, emailParam]);

  async function handleRetryPayment() {
    if (!order) return;
    setRetrying(true);
    try {
      const res = await fetch(`/api/v1/orders/${order.orderNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "retry_payment",
          simulateOutcome: "success",
          email: emailParam || order.guestEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message ?? "Payment retry failed.", "error");
      } else {
        notify("Test payment confirmed on existing order.", "success");
        await loadOrder();
      }
    } finally {
      setRetrying(false);
    }
  }

  async function handleCancelOrder() {
    if (!order || submittingAction) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/v1/orders/${order.orderNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          reason: "Cancelled by customer from order page",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message ?? "Unable to cancel order.", "error");
      } else {
        notify("Order cancelled.", "info");
        await loadOrder();
      }
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleRequestReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!order || submittingAction) return;
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/v1/orders/${order.orderNumber}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_return",
          reason: returnReason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message ?? "Unable to submit return request.", "error");
      } else {
        notify("Return request submitted for team review.", "success");
        setReturnReason("");
        await loadOrder();
      }
    } finally {
      setSubmittingAction(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-stone">
        Loading order details…
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-paper border border-border rounded-3xl p-8">
          <h1 className="font-serif text-2xl font-semibold mb-2">Order Unavailable</h1>
          <p className="text-sm text-stone mb-6">{error}</p>
          <Link
            href="/orders/track"
            className="inline-block rounded-xl bg-burgundy text-paper px-5 py-2.5 text-sm font-semibold"
          >
            Track Another Order
          </Link>
        </div>
      </div>
    );
  }

  const latestPayment = order.payments[0];
  const stepIndex = PROGRESS_STEPS.indexOf(order.status);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8 bf-animate-fade-in">
      {/* Status Banner */}
      <div
        className={`rounded-3xl border p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          order.paymentStatus === "FAILED"
            ? "bg-red-50 border-red-200"
            : "bg-paper border-border shadow-2xs"
        }`}
      >
        <div className="flex items-start gap-3.5">
          {order.paymentStatus === "FAILED" ? (
            <AlertTriangle className="w-7 h-7 text-burgundy shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-7 h-7 text-sage shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-xs font-mono text-stone uppercase tracking-wider">
              Order Reference: {order.orderNumber}
            </p>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-charcoal mt-1">
              {order.paymentStatus === "FAILED"
                ? "Payment Declined — Action Required"
                : `Order ${order.status.replace("_", " ")}`}
            </h1>
            {latestPayment?.isTestTransaction && (
              <p className="text-xs font-medium text-burgundy mt-1.5">
                [Development Test Transaction — No real financial charge was processed]
              </p>
            )}
          </div>
        </div>

        {order.paymentStatus === "FAILED" && (
          <button
            type="button"
            disabled={retrying}
            onClick={() => void handleRetryPayment()}
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-5 py-3 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            {retrying ? "Retrying…" : "Retry Test Payment"}
          </button>
        )}
      </div>

      {/* Visual Progress Tracker */}
      {order.status !== "CANCELLED" && order.status !== "REFUNDED" && (
        <div className="bg-paper border border-border rounded-3xl p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {PROGRESS_STEPS.map((st, idx) => {
              const reached = stepIndex >= idx;
              return (
                <div key={st} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
                        reached
                          ? "bg-burgundy text-paper"
                          : "bg-linen text-stone border border-border"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`text-xs font-semibold uppercase tracking-wider ${
                        reached ? "text-charcoal" : "text-stone"
                      }`}
                    >
                      {st}
                    </span>
                  </div>
                  <div
                    className={`h-1.5 rounded-full ${
                      reached ? "bg-burgundy" : "bg-linen"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Items Snapshot */}
          <div className="bg-paper border border-border rounded-3xl p-6 sm:p-7">
            <h2 className="font-serif text-2xl font-semibold mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-burgundy" />
              Items Ordered
            </h2>
            <ul className="divide-y divide-border text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="py-3.5 flex justify-between gap-4">
                  <div>
                    <p className="font-semibold text-charcoal">{item.productName}</p>
                    {item.variantName && (
                      <p className="text-xs text-stone">{item.variantName}</p>
                    )}
                    <p className="text-xs font-mono text-stone mt-0.5">
                      SKU: {item.sku} · Qty: {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">
                    {formatGbp(item.lineTotalPence)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Shipment Tracking */}
          {order.shipments.length > 0 && (
            <div className="bg-paper border border-border rounded-3xl p-6 sm:p-7">
              <h2 className="font-serif text-2xl font-semibold mb-3 flex items-center gap-2">
                <Truck className="w-5 h-5 text-burgundy" />
                Dispatch &amp; Tracking
              </h2>
              {order.shipments.map((s) => (
                <div key={s.id} className="rounded-2xl bg-ivory border border-border p-4 text-sm space-y-1">
                  <p>
                    <strong>Carrier:</strong> {s.carrier}
                  </p>
                  <p className="font-mono">
                    <strong>Tracking Reference:</strong> {s.trackingNumber}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Status Timeline */}
          <div className="bg-paper border border-border rounded-3xl p-6 sm:p-7">
            <h2 className="font-serif text-2xl font-semibold mb-4">Order Timeline</h2>
            <ol className="space-y-4 text-sm">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="border-l-2 border-burgundy pl-4">
                  <p className="font-semibold text-charcoal">
                    {h.toStatus.replace("_", " ")}
                  </p>
                  {h.note && <p className="text-xs text-stone mt-0.5">{h.note}</p>}
                  <p className="text-[11px] text-stone mt-0.5">
                    {new Date(h.createdAt).toLocaleString("en-GB")}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Totals & Delivery */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-paper border border-border rounded-3xl p-6 sm:p-7 space-y-3 text-sm">
            <h2 className="font-serif text-2xl font-semibold">Payment Summary</h2>
            <div className="flex justify-between">
              <span className="text-stone">Subtotal</span>
              <span className="tabular-nums">{formatGbp(order.subtotalPence)}</span>
            </div>
            {order.discountPence > 0 && (
              <div className="flex justify-between text-sage font-medium">
                <span>Discount</span>
                <span className="tabular-nums">−{formatGbp(order.discountPence)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-stone">{order.deliveryMethodName}</span>
              <span className="tabular-nums">
                {order.deliveryPence === 0
                  ? "Free"
                  : formatGbp(order.deliveryPence)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-stone">
              <span>Included UK VAT</span>
              <span className="tabular-nums">{formatGbp(order.taxPence)}</span>
            </div>
            <div className="flex justify-between font-semibold text-lg border-t border-border pt-3">
              <span>Total</span>
              <span className="tabular-nums">{formatGbp(order.totalPence)}</span>
            </div>
          </div>

          <div className="bg-paper border border-border rounded-3xl p-6 sm:p-7 text-sm space-y-1">
            <h2 className="font-serif text-2xl font-semibold mb-2">Delivery Address</h2>
            <p className="font-medium">{order.shippingAddress.recipientName}</p>
            <p className="text-stone">{order.shippingAddress.line1}</p>
            <p className="text-stone">
              {order.shippingAddress.city} {order.shippingAddress.postcode}
            </p>
          </div>

          {user &&
            (order.status === "PENDING_PAYMENT" || order.status === "CONFIRMED") && (
              <div className="bg-paper border border-border rounded-3xl p-6 space-y-3">
                <h2 className="font-serif text-xl font-semibold">Manage Order</h2>
                <p className="text-xs text-stone">
                  This order has not entered warehouse processing yet and can be cancelled.
                </p>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => void handleCancelOrder()}
                  className="rounded-xl border border-burgundy text-burgundy px-4 py-2.5 text-xs font-semibold hover:bg-burgundy hover:text-paper transition-colors disabled:opacity-50"
                >
                  {submittingAction ? "Cancelling…" : "Cancel Order"}
                </button>
              </div>
            )}

          {order.returnRequests && order.returnRequests.length > 0 && (
            <div className="bg-paper border border-border rounded-3xl p-6 space-y-2.5 text-xs">
              <h2 className="font-serif text-xl font-semibold text-charcoal">
                Return Requests
              </h2>
              {order.returnRequests.map((rr) => (
                <div key={rr.id} className="rounded-xl bg-ivory border border-border p-3.5 space-y-1">
                  <p className="font-semibold text-burgundy">Status: {rr.status}</p>
                  <p className="text-stone">{rr.reason}</p>
                  {rr.adminNotes && (
                    <p className="text-charcoal">Team note: {rr.adminNotes}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {user && order.status === "DELIVERED" && (
            <form
              onSubmit={handleRequestReturn}
              className="bg-paper border border-border rounded-3xl p-6 space-y-3"
            >
              <h2 className="font-serif text-xl font-semibold">Request a Return</h2>
              <textarea
                required
                minLength={5}
                rows={3}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Describe reason for return or transit issue…"
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-xs"
              />
              <button
                type="submit"
                disabled={submittingAction}
                className="rounded-xl bg-charcoal text-ivory px-4 py-2.5 text-xs font-semibold hover:bg-burgundy transition-colors disabled:opacity-50"
              >
                {submittingAction ? "Submitting…" : "Submit Return Request"}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
