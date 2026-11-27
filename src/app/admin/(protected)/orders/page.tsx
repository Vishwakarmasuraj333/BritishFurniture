"use client";

import React, { useEffect, useState } from "react";
import { formatGbp } from "@/lib/money";

interface OrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  guestEmail: string;
  status: string;
  paymentStatus: string;
  totalPence: number;
  deliveryMethodName: string;
  createdAt: string;
  shippingAddress?: {
    recipientName?: string;
    line1?: string;
    city?: string;
    postcode?: string;
  };
  items: Array<{ id: string; productName: string; sku: string; quantity: number }>;
  shipments: Array<{ id: string; carrier: string; trackingNumber: string }>;
  returnRequests?: Array<{
    id: string;
    reason: string;
    status: string;
    adminNotes: string | null;
    createdAt: string;
  }>;
}

const NEXT_STATUSES: Record<string, string[]> = {
  PENDING_PAYMENT: ["CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [selected, setSelected] = useState<OrderRow | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [carrier, setCarrier] = useState("DX Freight UK");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [refundReason, setRefundReason] = useState("Customer cancellation / return");
  const [returnNotes, setReturnNotes] = useState<Record<string, string>>({});
  const [confirmRefund, setConfirmRefund] = useState<OrderRow | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load(qOverride?: string, statusOverride?: string) {
    const qVal = qOverride ?? search;
    const stVal = statusOverride ?? statusFilter;
    const params = new URLSearchParams();
    if (qVal.trim()) params.set("q", qVal.trim());
    if (stVal && stVal !== "ALL") params.set("status", stVal);
    const qs = params.toString();
    const res = await fetch(`/api/v1/admin/orders${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (res.ok) {
      setOrders(json.data.orders);
      if (selected) {
        const refreshed = json.data.orders.find((o: OrderRow) => o.id === selected.id);
        setSelected(refreshed ?? null);
      }
    }
  }

  useEffect(() => {
    fetch("/api/v1/admin/orders", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setOrders(json.data.orders);
      });
  }, []);

  async function transition(orderId: string, toStatus: string) {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "transition", orderId, toStatus }),
    });
    const json = await res.json();
    if (!res.ok) setErr(json.error?.message ?? "Status update failed.");
    else {
      setMsg(`Order transitioned to ${toStatus}.`);
      await load();
    }
  }

  async function addShipment(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErr(null);
    const res = await fetch("/api/v1/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_shipment",
        orderId: selected.id,
        carrier,
        trackingNumber,
      }),
    });
    const json = await res.json();
    if (!res.ok) setErr(json.error?.message ?? "Failed to record shipment.");
    else {
      setTrackingNumber("");
      setMsg("Shipment tracking recorded.");
      await load();
    }
  }

  async function processFullRefund(order: OrderRow) {
    setErr(null);
    setConfirmRefund(null);
    const res = await fetch("/api/v1/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "refund",
        orderId: order.id,
        amountPence: order.totalPence,
        reason: refundReason,
      }),
    });
    const json = await res.json();
    if (!res.ok) setErr(json.error?.message ?? "Refund failed.");
    else {
      setMsg("Refund processed and recorded in audit log.");
      await load();
    }
  }

  async function moderateReturn(
    returnRequestId: string,
    status: "APPROVED" | "REJECTED" | "RECEIVED" | "REFUNDED"
  ) {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "moderate_return",
        returnRequestId,
        status,
        adminNotes: returnNotes[returnRequestId] || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) setErr(json.error?.message ?? "Unable to update return request.");
    else {
      setMsg(`Return request marked ${status}.`);
      await load();
    }
  }

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-charcoal">Orders &amp; Fulfilment</h1>
        <p className="text-xs text-stone mt-0.5">Validated state transitions, shipment tracking, returns moderation, and authorised refunds.</p>
      </div>

      {msg && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{msg}</p>}
      {err && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-900">{err}</p>}

      <div className="bg-paper border border-border rounded-2xl p-4 flex flex-wrap gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order #, customer, or email…"
          className="flex-1 min-w-[220px] rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void load(search, e.target.value);
          }}
          className="rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs font-medium"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING_PAYMENT">Pending Payment</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PROCESSING">Processing</option>
          <option value="DISPATCHED">Dispatched</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="REFUNDED">Refunded</option>
        </select>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl bg-charcoal text-ivory px-4 py-2 text-xs font-semibold hover:bg-burgundy transition-colors"
        >
          Search
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
          {orders.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone">No orders recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-linen/70 border-b border-border text-stone">
                <tr>
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setSelected(o)}
                    className={`cursor-pointer hover:bg-ivory transition-colors ${selected?.id === o.id ? "bg-burgundy-soft/40" : ""}`}
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-burgundy">{o.orderNumber}</td>
                    <td className="py-3 px-4">{o.customerName}</td>
                    <td className="py-3 px-4">{o.status}</td>
                    <td className="py-3 px-4">{o.paymentStatus}</td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">{formatGbp(o.totalPence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="lg:col-span-5 min-w-0 bg-paper border border-border rounded-2xl p-6 shadow-2xs sticky top-24">
          {!selected ? (
            <p className="text-sm text-stone text-center py-8">
              Select an order from the table to manage fulfilment, tracking, returns, or refunds.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="pb-3 border-b border-border">
                <p className="font-mono font-bold text-base text-burgundy">{selected.orderNumber}</p>
                <p className="text-stone mt-0.5">{selected.customerName} · {selected.guestEmail}</p>
                <p className="text-stone mt-0.5">{selected.deliveryMethodName}</p>
              </div>

              <div>
                <p className="font-semibold mb-1.5 text-charcoal">Items</p>
                <ul className="space-y-1 text-stone">
                  {selected.items.map((i) => (
                    <li key={i.id}>{i.quantity}× {i.productName} ({i.sku})</li>
                  ))}
                </ul>
              </div>

              {(NEXT_STATUSES[selected.status] ?? []).length > 0 && (
                <div className="pt-3 border-t border-border">
                  <p className="font-semibold mb-2">Advance Order Status</p>
                  <div className="flex flex-wrap gap-2">
                    {NEXT_STATUSES[selected.status].map((next) => (
                      <button
                        key={next}
                        type="button"
                        onClick={() => void transition(selected.id, next)}
                        className="rounded-xl bg-charcoal text-ivory px-3.5 py-2 font-semibold hover:bg-burgundy transition-colors"
                      >
                        Mark {next}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={addShipment} className="space-y-2.5 pt-3 border-t border-border">
                <p className="font-semibold">Record Shipment Tracking</p>
                <input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Carrier" className="w-full rounded-xl border border-border bg-ivory px-3 py-2" />
                <input required value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="Tracking reference" className="w-full rounded-xl border border-border bg-ivory px-3 py-2" />
                <button type="submit" className="rounded-xl bg-burgundy text-paper px-4 py-2 font-semibold">
                  Save Shipment
                </button>
              </form>

              {selected.paymentStatus === "PAID" && (
                <div className="space-y-2.5 pt-3 border-t border-border">
                  <p className="font-semibold">Issue Full Refund ({formatGbp(selected.totalPence)})</p>
                  <input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3 py-2" />
                  <button
                    type="button"
                    onClick={() => setConfirmRefund(selected)}
                    className="rounded-xl border border-burgundy text-burgundy px-4 py-2 font-semibold hover:bg-burgundy hover:text-paper transition-colors"
                  >
                    Process Refund
                  </button>
                </div>
              )}

              {selected.returnRequests && selected.returnRequests.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-border">
                  <p className="font-semibold">Return Requests ({selected.returnRequests.length})</p>
                  {selected.returnRequests.map((rr) => (
                    <div key={rr.id} className="rounded-xl border border-border bg-ivory p-3 space-y-2">
                      <p className="font-semibold text-burgundy">Status: {rr.status}</p>
                      <p className="text-stone">{rr.reason}</p>
                      <input
                        value={returnNotes[rr.id] ?? rr.adminNotes ?? ""}
                        onChange={(e) => setReturnNotes((p) => ({ ...p, [rr.id]: e.target.value }))}
                        placeholder="Staff note for customer…"
                        className="w-full rounded-lg border border-border bg-paper px-2.5 py-1.5"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {(["APPROVED", "RECEIVED", "REJECTED"] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void moderateReturn(rr.id, st)}
                            className="rounded-lg border border-border bg-paper px-2.5 py-1 font-semibold hover:bg-linen"
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Refund Confirmation Modal */}
      {confirmRefund && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="refund-confirm-title"
        >
          <div className="bg-paper border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl bf-animate-pop-in">
            <h2 id="refund-confirm-title" className="font-serif text-xl font-semibold text-charcoal">
              Confirm Full Refund
            </h2>
            <p className="text-xs text-stone leading-relaxed">
              Refund <strong>{formatGbp(confirmRefund.totalPence)}</strong> for order{" "}
              <strong className="font-mono">{confirmRefund.orderNumber}</strong>? This action is recorded in the immutable audit log.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRefund(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void processFullRefund(confirmRefund)}
                className="rounded-xl bg-burgundy text-paper px-4 py-2 text-xs font-semibold"
              >
                Confirm Refund
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
