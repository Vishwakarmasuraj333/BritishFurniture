"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, UserPlus, X } from "lucide-react";

interface StaffRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: "ACTIVE" | "SUSPENDED";
  role: { code: string; name: string };
}

interface RoleRow {
  id: string;
  code: string;
  name: string;
}

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { email: string } | null;
}

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [confirmSuspend, setConfirmSuspend] = useState<StaffRow | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRoleCode, setNewRoleCode] = useState("CATALOGUE_MANAGER");
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/admin/staff", { cache: "no-store" });
    const json = await res.json();
    if (!json.success) setErr(json.error?.message ?? "Access restricted.");
    else {
      setStaff(json.data.staff);
      setRoles(json.data.roles ?? []);
      setAuditLogs(json.data.auditLogs);
    }
  }

  useEffect(() => {
    fetch("/api/v1/admin/staff", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!json.success) setErr(json.error?.message ?? "Access restricted.");
        else {
          setStaff(json.data.staff);
          setRoles(json.data.roles ?? []);
          setAuditLogs(json.data.auditLogs);
        }
      });
  }, []);

  async function updateStaff(
    member: StaffRow,
    payload: { roleCode?: string; status?: "ACTIVE" | "SUSPENDED" }
  ) {
    setErr(null);
    setMsg(null);
    setConfirmSuspend(null);
    const res = await fetch("/api/v1/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: member.id, ...payload }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error?.message ?? "Unable to update staff member.");
      return;
    }
    setMsg(`Updated ${member.email}.`);
    await load();
  }

  async function createStaffMember(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setCreating(true);
    try {
      const res = await fetch("/api/v1/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: newFirstName,
          lastName: newLastName,
          email: newEmail,
          password: newPassword,
          roleCode: newRoleCode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error?.message ?? "Unable to create staff account.");
        return;
      }
      setMsg(`Created staff account for ${json.data.staffMember.email}.`);
      setNewFirstName("");
      setNewLastName("");
      setNewEmail("");
      setNewPassword("");
      setShowCreate(false);
      await load();
    } finally {
      setCreating(false);
    }
  }

  if (err && staff.length === 0) {
    return <p className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-900">{err}</p>;
  }

  return (
    <div className="space-y-8 bf-animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal">Staff Roles &amp; Audit Trail</h1>
          <p className="text-xs text-stone mt-0.5">
            Granular RBAC permissions enforced on every server service function and protected endpoint.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy text-paper px-4 py-2.5 text-xs font-semibold hover:bg-burgundy-dark shadow-2xs shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Add Staff Member
        </button>
      </div>

      {showCreate && (
        <form onSubmit={createStaffMember} className="bg-paper border border-border rounded-2xl p-6 space-y-4 shadow-xs bf-animate-pop-in">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-charcoal">Create Staff Account</h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              aria-label="Close create staff form"
              className="p-1 text-stone hover:text-charcoal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">First Name *</label>
              <input required value={newFirstName} onChange={(e) => setNewFirstName(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Last Name *</label>
              <input required value={newLastName} onChange={(e) => setNewLastName(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Staff Email *</label>
              <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="colleague@britishfurnitures.co.uk" className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Role *</label>
              <select value={newRoleCode} onChange={(e) => setNewRoleCode(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm">
                {roles.map((r) => (
                  <option key={r.id} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Initial Password * (10+ chars, upper, lower &amp; number)</label>
              <input type="password" required minLength={10} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2 text-sm" />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={creating} className="rounded-xl bg-burgundy text-paper px-5 py-2.5 text-xs font-semibold disabled:opacity-50">
              {creating ? "Creating…" : "Create Staff Account"}
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-border px-4 py-2.5 text-xs">
              Cancel
            </button>
          </div>
        </form>
      )}

      {msg && <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium">{msg}</p>}
      {err && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-900">{err}</p>}

      <div className="bg-paper border border-border rounded-2xl overflow-x-auto shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-linen/70 border-b border-border text-stone">
            <tr>
              <th className="py-3.5 px-4">Staff Member</th>
              <th className="py-3.5 px-4">Email</th>
              <th className="py-3.5 px-4">Role</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Access Control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {staff.map((s) => (
              <tr key={s.id} className="hover:bg-ivory/70">
                <td className="py-3 px-4 font-medium text-charcoal">{s.firstName} {s.lastName}</td>
                <td className="py-3 px-4">{s.email}</td>
                <td className="py-3 px-4">
                  <select
                    aria-label={`Role for ${s.email}`}
                    value={s.role.code}
                    onChange={(e) => void updateStaff(s, { roleCode: e.target.value })}
                    className="rounded-xl border border-border bg-ivory px-2.5 py-1.5 font-semibold text-burgundy"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4">
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold ${s.status === "ACTIVE" ? "bg-green-50 text-sage" : "bg-red-50 text-burgundy"}`}>
                    {s.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      s.status === "ACTIVE"
                        ? setConfirmSuspend(s)
                        : void updateStaff(s, { status: "ACTIVE" })
                    }
                    className="text-burgundy font-semibold hover:underline"
                  >
                    {s.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-paper border border-border rounded-2xl p-4 sm:p-6 shadow-2xs">
        <h2 className="font-serif text-xl font-semibold mb-4 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-burgundy shrink-0" /> Immutable Audit Log
        </h2>
        <ul className="divide-y divide-border text-xs">
          {auditLogs.map((a) => (
            <li key={a.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
              <span className="min-w-0 break-words">
                <strong className="text-charcoal">{a.action}</strong> · {a.entityType}{" "}
                <span className="font-mono text-stone break-all">({a.entityId})</span>
                {a.actor ? <span className="break-all"> · {a.actor.email}</span> : ""}
              </span>
              <span className="text-stone shrink-0 text-[11px] sm:text-xs">{new Date(a.createdAt).toLocaleString("en-GB")}</span>
            </li>
          ))}
        </ul>
      </div>

      {confirmSuspend && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suspend-staff-title"
        >
          <div className="bg-paper border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl bf-animate-pop-in">
            <h2 id="suspend-staff-title" className="font-serif text-xl font-semibold text-charcoal">
              Suspend Staff Account?
            </h2>
            <p className="text-xs text-stone leading-relaxed">
              Suspending <strong>{confirmSuspend.email}</strong> immediately revokes all active sessions for this user.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSuspend(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void updateStaff(confirmSuspend, { status: "SUSPENDED" })}
                className="rounded-xl bg-burgundy text-paper px-4 py-2 text-xs font-semibold"
              >
                Confirm Suspension
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
