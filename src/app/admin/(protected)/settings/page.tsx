"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Server } from "lucide-react";

export default function AdminSettingsPage() {
  const [storeName, setStoreName] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [freeDeliveryGbp, setFreeDeliveryGbp] = useState("250");
  const [returnWindowDays, setReturnWindowDays] = useState("30");
  const [announcementText, setAnnouncementText] = useState("");
  const [popupTitle, setPopupTitle] = useState("");
  const [integrations, setIntegrations] = useState<Record<string, unknown> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/admin/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.success) {
          const c = j.data.config;
          setStoreName(c.storeName);
          setSupportPhone(c.supportPhone);
          setSupportEmail(c.supportEmail);
          setFreeDeliveryGbp(String(c.freeDeliveryThresholdPence / 100));
          setReturnWindowDays(String(c.returnWindowDays));
          setAnnouncementText(c.announcementText);
          setPopupTitle(c.newsletterPopupTitle);
          setIntegrations(j.data.integrations);
        }
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeName,
        supportPhone,
        supportEmail,
        freeDeliveryThresholdPence: Math.round(Number(freeDeliveryGbp) * 100),
        returnWindowDays: Number(returnWindowDays),
        announcementText,
        newsletterPopupTitle: popupTitle,
      }),
    });
    if (res.ok) setMsg("Store settings saved and storefront revalidated.");
  }

  return (
    <div className="space-y-6 bf-animate-fade-in">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-charcoal">Store Settings</h1>
        <p className="text-xs text-stone mt-0.5">
          Configure GBP delivery thresholds, return policies, and announcements. Secret API keys remain server-only in environment variables.
        </p>
      </div>

      {msg && (
        <p role="status" className="rounded-xl bg-paper border border-sage/30 px-4 py-2.5 text-xs text-sage font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </p>
      )}

      <form onSubmit={handleSave} className="bg-paper border border-border rounded-2xl p-6 sm:p-7 space-y-5 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Store Name</label>
            <input value={storeName} onChange={(e) => setStoreName(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Support Phone</label>
            <input value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Support Email</label>
            <input value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Free Delivery Threshold (£ GBP)</label>
            <input type="number" value={freeDeliveryGbp} onChange={(e) => setFreeDeliveryGbp(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Return Window (Days)</label>
            <input type="number" value={returnWindowDays} onChange={(e) => setReturnWindowDays(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Newsletter Popup Headline</label>
            <input value={popupTitle} onChange={(e) => setPopupTitle(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Announcement Bar Text</label>
          <input value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm" />
        </div>
        <button type="submit" className="rounded-xl bg-burgundy text-paper px-6 py-2.5 text-xs font-semibold hover:bg-burgundy-dark">
          Save Settings
        </button>
      </form>

      {integrations && (
        <div className="bg-paper border border-border rounded-2xl p-6 text-xs space-y-3 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
            <Server className="w-4 h-4 text-burgundy" /> Environment Integration Status
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-ivory border border-border p-3.5">
              <p className="text-stone">Payment Provider</p>
              <p className="font-semibold text-charcoal mt-1">{String(integrations.paymentProvider)}</p>
              <p className="text-[11px] text-stone mt-0.5">Stripe live: {String(integrations.stripeConfigured)}</p>
            </div>
            <div className="rounded-xl bg-ivory border border-border p-3.5">
              <p className="text-stone">Email Provider</p>
              <p className="font-semibold text-charcoal mt-1">{String(integrations.emailProvider)}</p>
            </div>
            <div className="rounded-xl bg-ivory border border-border p-3.5">
              <p className="text-stone">Object Storage</p>
              <p className="font-semibold text-charcoal mt-1">{String(integrations.storageProvider)}</p>
            </div>
            <div className="rounded-xl bg-ivory border border-border p-3.5">
              <p className="text-stone">Redis Rate Limiting</p>
              <p className="font-semibold text-charcoal mt-1">{integrations.redisConfigured ? "Connected" : "In-Memory Dev"}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
