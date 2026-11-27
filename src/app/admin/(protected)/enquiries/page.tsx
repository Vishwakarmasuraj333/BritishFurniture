"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

interface EnquiryRow {
  id: string;
  reference: string;
  type: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  subject: string;
  message: string;
  status: string;
  internalNotes: string | null;
  assignedToId: string | null;
  createdAt: string;
}

interface SubscriberRow {
  id: string;
  email: string;
  status: string;
  source: string;
  consentGivenAt: string;
}

interface StaffOption {
  id: string;
  firstName: string;
  lastName: string;
}

export default function AdminEnquiriesPage() {
  const [tab, setTab] = useState<"enquiries" | "subscribers">("enquiries");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffOption[]>([]);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/admin/enquiries", { cache: "no-store" });
    const json = await res.json();
    if (res.ok) {
      setEnquiries(json.data.enquiries);
      setSubscribers(json.data.subscribers);
      setStaffUsers(json.data.staffUsers ?? []);
    }
  }

  useEffect(() => {
    fetch("/api/v1/admin/enquiries", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setEnquiries(json.data.enquiries);
          setSubscribers(json.data.subscribers);
          setStaffUsers(json.data.staffUsers ?? []);
        }
      });
  }, []);

  async function updateEnquiry(
    row: EnquiryRow,
    patch: { status?: string; assignedToId?: string | null; internalNotes?: string }
  ) {
    const res = await fetch("/api/v1/admin/enquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: row.id,
        status: patch.status ?? row.status,
        assignedToId:
          patch.assignedToId !== undefined ? patch.assignedToId : row.assignedToId,
        internalNotes:
          patch.internalNotes !== undefined
            ? patch.internalNotes
            : row.internalNotes ?? undefined,
      }),
    });
    if (res.ok) {
      setMsg(`Updated enquiry ${row.reference}.`);
      await load();
    }
  }

  async function handleExportCsv() {
    const res = await fetch("/api/v1/admin/enquiries?export=subscribers_csv", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "newsletter-subscribers.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const visibleEnquiries =
    typeFilter === "ALL"
      ? enquiries
      : enquiries.filter((e) => e.type === typeFilter);

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal">Enquiries &amp; Mailing List</h1>
          <p className="text-xs text-stone mt-0.5">
            Contact, bespoke, installation briefs, staff assignment, and consented newsletter exports.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-paper border border-border p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab("enquiries")}
            className={`px-3.5 py-2 rounded-lg font-semibold ${tab === "enquiries" ? "bg-burgundy text-paper" : "text-stone hover:text-charcoal"
              }`}
          >
            Enquiries ({enquiries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("subscribers")}
            className={`px-3.5 py-2 rounded-lg font-semibold ${tab === "subscribers" ? "bg-burgundy text-paper" : "text-stone hover:text-charcoal"
              }`}
          >
            Subscribers ({subscribers.length})
          </button>
        </div>
      </div>

      {msg && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{msg}</p>}

      {tab === "enquiries" && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {["ALL", "CONTACT", "BESPOKE", "INSTALLATION", "SPECIAL_ORDER", "SUPPORT"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border ${typeFilter === t
                  ? "bg-charcoal border-charcoal text-ivory"
                  : "bg-paper border-border text-stone hover:text-charcoal"
                  }`}
              >
                {t.replace("_", " ")}
              </button>
            ))}
          </div>

          <div className="bg-paper border border-border rounded-2xl overflow-hidden shadow-2xs">
            {visibleEnquiries.length === 0 ? (
              <p className="p-8 text-center text-xs text-stone">No enquiries in this filter.</p>
            ) : (
              <div className="divide-y divide-border">
                {visibleEnquiries.map((e) => (
                  <div key={e.id} className="p-5 sm:p-6 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="font-mono font-bold text-burgundy mr-2">{e.reference}</span>
                        <span className="rounded-full bg-linen px-2.5 py-0.5 font-semibold mr-2">{e.type}</span>
                        <strong className="text-charcoal text-sm">{e.subject}</strong>
                      </div>
                      <span className="text-stone">{new Date(e.createdAt).toLocaleString("en-GB")}</span>
                    </div>
                    <p className="text-stone">
                      From: <strong className="text-charcoal">{e.name}</strong> ({e.email}
                      {e.phone ? ` · ${e.phone}` : ""}
                      {e.company ? ` · ${e.company}` : ""})
                    </p>
                    <p className="rounded-xl bg-ivory border border-border p-3.5 text-charcoal whitespace-pre-line">
                      {e.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5">
                        <span className="text-stone">Status:</span>
                        <select
                          value={e.status}
                          onChange={(ev) => void updateEnquiry(e, { status: ev.target.value })}
                          className="rounded-lg border border-border bg-ivory px-2.5 py-1.5"
                        >
                          <option value="NEW">NEW</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="RESOLVED">RESOLVED</option>
                          <option value="CLOSED">CLOSED</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <span className="text-stone">Assignee:</span>
                        <select
                          value={e.assignedToId ?? ""}
                          onChange={(ev) =>
                            void updateEnquiry(e, { assignedToId: ev.target.value || null })
                          }
                          className="rounded-lg border border-border bg-ivory px-2.5 py-1.5"
                        >
                          <option value="">Unassigned</option>
                          {staffUsers.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.firstName} {st.lastName}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="flex-1 min-w-[220px] flex gap-1.5">
                        <input
                          value={notesDraft[e.id] ?? e.internalNotes ?? ""}
                          onChange={(ev) =>
                            setNotesDraft((p) => ({ ...p, [e.id]: ev.target.value }))
                          }
                          placeholder="Internal staff notes…"
                          className="flex-1 rounded-lg border border-border bg-ivory px-3 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void updateEnquiry(e, {
                              internalNotes: notesDraft[e.id] ?? e.internalNotes ?? "",
                            })
                          }
                          className="rounded-lg bg-charcoal text-ivory px-3.5 py-1.5 font-semibold hover:bg-burgundy transition-colors"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {tab === "subscribers" && (
        <section className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-4">
            <h2 className="font-serif text-xl font-semibold">
              Newsletter Subscribers ({subscribers.length})
            </h2>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-ivory px-3.5 py-2 text-xs font-semibold text-charcoal hover:bg-linen transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-burgundy" />
              Export CSV
            </button>
          </div>
          {subscribers.length === 0 ? (
            <p className="p-6 text-xs text-stone">No newsletter subscribers yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-linen/70 border-b border-border text-stone">
                <tr>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Source</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Consent Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {subscribers.map((s) => (
                  <tr key={s.id} className="hover:bg-ivory/70">
                    <td className="py-3 px-4 font-medium">{s.email}</td>
                    <td className="py-3 px-4">{s.source}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full font-semibold ${s.status === "SUBSCRIBED" ? "bg-green-50 text-sage" : "bg-linen text-stone"}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-stone">{new Date(s.consentGivenAt).toLocaleString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
