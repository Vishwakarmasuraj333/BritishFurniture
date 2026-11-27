"use client";

import React, { useEffect, useState } from "react";

interface InventoryRow {
  id: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableStock: number;
  lowStockThreshold: number;
  product: { id: string; name: string; sku: string; status: string };
  variant: { id: string; name: string; sku: string } | null;
  movements: Array<{
    id: string;
    delta: number;
    reason: string;
    note: string | null;
    createdAt: string;
  }>;
}

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [deltas, setDeltas] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/admin/inventory", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setItems(json.data.inventory);
  }

  useEffect(() => {
    fetch("/api/v1/admin/inventory", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setItems(json.data.inventory);
      });
  }, []);

  async function adjust(invId: string) {
    setMsg(null);
    setErr(null);
    const delta = Number(deltas[invId] ?? 0);
    if (!Number.isInteger(delta) || delta === 0) {
      setErr("Enter a non-zero integer adjustment (e.g. 5 or -2).");
      return;
    }

    const res = await fetch("/api/v1/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inventoryId: invId,
        delta,
        reason: delta > 0 ? "RESTOCK" : "MANUAL_ADJUSTMENT",
        note: notes[invId] || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error?.message ?? "Adjustment failed.");
    } else {
      setMsg("Stock level updated transactionally.");
      setDeltas((p) => ({ ...p, [invId]: "" }));
      setNotes((p) => ({ ...p, [invId]: "" }));
      await load();
    }
  }

  const filtered = items.filter((inv) => {
    const matchesLow = !lowOnly || inv.availableStock <= inv.lowStockThreshold;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      inv.product.name.toLowerCase().includes(q) ||
      (inv.variant?.sku ?? inv.product.sku).toLowerCase().includes(q);
    return matchesLow && matchesQ;
  });

  const lowCount = items.filter((i) => i.availableStock <= i.lowStockThreshold).length;
  const reservedTotal = items.reduce((s, i) => s + i.quantityReserved, 0);

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal">Inventory Control</h1>
          <p className="text-xs text-stone mt-0.5">
            SKU-level stock on hand, active checkout reservations, and auditable movement logs.
          </p>
        </div>
        <div className="flex gap-3 text-xs">
          <div className="rounded-xl bg-paper border border-border px-3.5 py-2">
            Total SKUs: <strong className="tabular-nums">{items.length}</strong>
          </div>
          <div className="rounded-xl bg-paper border border-border px-3.5 py-2">
            Reserved: <strong className="tabular-nums">{reservedTotal}</strong>
          </div>
          <div className="rounded-xl bg-burgundy-soft border border-burgundy/20 px-3.5 py-2 text-burgundy">
            Low / Zero: <strong className="tabular-nums">{lowCount}</strong>
          </div>
        </div>
      </div>

      {msg && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{msg}</p>}
      {err && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-900">{err}</p>}

      <div className="bg-paper border border-border rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by product name or SKU…"
          className="flex-1 min-w-[220px] rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs"
        />
        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={(e) => setLowOnly(e.target.checked)}
          />
          Low-Stock Alerts Only
        </label>
      </div>

      <div className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-linen/70 border-b border-border text-stone">
            <tr>
              <th className="py-3.5 px-4">Product / Variant</th>
              <th className="py-3.5 px-4">SKU</th>
              <th className="py-3.5 px-4">On Hand</th>
              <th className="py-3.5 px-4">Reserved</th>
              <th className="py-3.5 px-4">Available</th>
              <th className="py-3.5 px-4">Adjust (+/-)</th>
              <th className="py-3.5 px-4 text-right">History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((inv) => (
              <React.Fragment key={inv.id}>
                <tr className="hover:bg-ivory/70">
                  <td className="py-3 px-4">
                    <p className="font-medium text-charcoal">{inv.product.name}</p>
                    {inv.variant && <p className="text-stone">{inv.variant.name}</p>}
                  </td>
                  <td className="py-3 px-4 font-mono text-stone">{inv.variant?.sku ?? inv.product.sku}</td>
                  <td className="py-3 px-4 tabular-nums">{inv.quantityOnHand}</td>
                  <td className="py-3 px-4 text-stone tabular-nums">{inv.quantityReserved}</td>
                  <td className="py-3 px-4">
                    <span className={`font-semibold px-2.5 py-0.5 rounded-full tabular-nums ${inv.availableStock <= inv.lowStockThreshold ? "bg-burgundy-soft text-burgundy" : "bg-green-50 text-sage"}`}>
                      {inv.availableStock}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        placeholder="+5 / -2"
                        value={deltas[inv.id] ?? ""}
                        onChange={(e) => setDeltas((p) => ({ ...p, [inv.id]: e.target.value }))}
                        className="w-20 rounded-lg border border-border bg-ivory px-2 py-1.5"
                      />
                      <input
                        type="text"
                        placeholder="Reason note"
                        value={notes[inv.id] ?? ""}
                        onChange={(e) => setNotes((p) => ({ ...p, [inv.id]: e.target.value }))}
                        className="w-28 rounded-lg border border-border bg-ivory px-2 py-1.5"
                      />
                      <button
                        type="button"
                        onClick={() => void adjust(inv.id)}
                        className="rounded-lg bg-charcoal text-ivory px-3 py-1.5 font-semibold hover:bg-burgundy transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expandedId === inv.id ? null : inv.id)}
                      className="text-burgundy font-semibold hover:underline"
                    >
                      {expandedId === inv.id ? "Hide" : `Logs (${inv.movements.length})`}
                    </button>
                  </td>
                </tr>
                {expandedId === inv.id && (
                  <tr className="bg-ivory/70">
                    <td colSpan={7} className="px-6 py-3">
                      {inv.movements.length === 0 ? (
                        <p className="text-stone">No recent movements recorded.</p>
                      ) : (
                        <ul className="space-y-1">
                          {inv.movements.map((m) => (
                            <li key={m.id} className="flex justify-between max-w-2xl">
                              <span>
                                <strong className="font-mono">{m.delta > 0 ? `+${m.delta}` : m.delta}</strong> · {m.reason}{m.note ? ` — ${m.note}` : ""}
                              </span>
                              <span className="text-stone">{new Date(m.createdAt).toLocaleString("en-GB")}</span>
                            </li>
                          ))}
                        </ul>
                      )}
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
