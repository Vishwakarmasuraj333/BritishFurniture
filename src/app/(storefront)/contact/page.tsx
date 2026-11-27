"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Phone, Mail, MapPin, CheckCircle2, ArrowRight } from "lucide-react";

const ENQUIRY_TYPES = [
  { id: "CONTACT" as const, label: "General Contact" },
  { id: "BESPOKE" as const, label: "Bespoke Furniture" },
  { id: "INSTALLATION" as const, label: "Installation Quote" },
  { id: "SPECIAL_ORDER" as const, label: "Bulk Trade Order" },
  { id: "SUPPORT" as const, label: "Order Support" },
];

function ContactFormInner() {
  const sp = useSearchParams();
  const initialType =
    (sp.get("type") as
      | "CONTACT"
      | "BESPOKE"
      | "INSTALLATION"
      | "SPECIAL_ORDER"
      | "SUPPORT") ?? "CONTACT";

  const [type, setType] = useState(initialType);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          name,
          email,
          phone,
          company,
          subject,
          message,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to submit enquiry.");
        return;
      }
      setReference(json.data.enquiry.reference);
      setSubject("");
      setMessage("");
    } catch {
      setError("Network error submitting enquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 bf-animate-fade-in">
      <div className="lg:col-span-5 space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-burgundy font-semibold">
            Southampton Trade &amp; Support Desk
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-charcoal mt-1.5 leading-tight">
            Contact British Furniture
          </h1>
          <p className="text-sm sm:text-base text-stone mt-3 leading-relaxed">
            Speak with our furniture specialists regarding commercial fit-outs, bespoke upholstery fabrics, bulk pricing, or order assistance.
          </p>
        </div>

        <div className="bg-paper border border-border rounded-3xl p-7 space-y-5 text-sm shadow-2xs">
          <div className="flex items-start gap-3.5">
            <span className="w-9 h-9 rounded-full bg-burgundy-soft text-burgundy flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-stone font-semibold">Telephone</p>
              <a href="tel:03303209609" className="text-lg font-bold text-charcoal hover:text-burgundy transition-colors">
                03303209609
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <span className="w-9 h-9 rounded-full bg-burgundy-soft text-burgundy flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-stone font-semibold">Trade &amp; Customer Email</p>
              <a
                href="mailto:trade@britishfurniture.co.uk"
                className="text-charcoal hover:text-burgundy transition-colors"
              >
                trade@britishfurniture.co.uk
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <span className="w-9 h-9 rounded-full bg-burgundy-soft text-burgundy flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-stone font-semibold">Showroom &amp; Head Office</p>
              <p className="text-stone">
                12 Shirley Road, Southampton, SO15 3EU, United Kingdom
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-paper border border-border rounded-3xl p-6 sm:p-10 shadow-xs">
        {reference ? (
          <div className="py-12 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-sage mx-auto" />
            <h2 className="font-serif text-3xl font-semibold text-charcoal">
              Enquiry Received
            </h2>
            <p className="text-sm text-stone">
              Reference{" "}
              <span className="font-mono font-bold text-burgundy bg-linen px-2.5 py-1 rounded">
                {reference}
              </span>{" "}
              has been logged with our Southampton team.
            </p>
            <button
              type="button"
              onClick={() => setReference(null)}
              className="rounded-xl border border-border bg-ivory px-5 py-2.5 text-xs font-semibold hover:bg-linen"
            >
              Send Another Enquiry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <p className="text-xs font-medium text-charcoal mb-2">Enquiry Category</p>
              <div className="flex flex-wrap gap-2">
                {ENQUIRY_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setType(t.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${type === t.id
                      ? "bg-burgundy border-burgundy text-paper"
                      : "bg-ivory border-border text-charcoal hover:bg-linen"
                      }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="enq-name" className="block text-xs font-medium mb-1.5">
                  Full Name *
                </label>
                <input
                  id="enq-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="enq-email" className="block text-xs font-medium mb-1.5">
                  Email Address *
                </label>
                <input
                  id="enq-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="enq-phone" className="block text-xs font-medium mb-1.5">
                  Phone Number
                </label>
                <input
                  id="enq-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="enq-company" className="block text-xs font-medium mb-1.5">
                  Company / Organisation
                </label>
                <input
                  id="enq-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="enq-subject" className="block text-xs font-medium mb-1.5">
                Subject *
              </label>
              <input
                id="enq-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm focus:bg-paper focus:border-burgundy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="enq-message" className="block text-xs font-medium mb-1.5">
                Project Details / Message *
              </label>
              <textarea
                id="enq-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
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
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-burgundy text-paper px-7 py-3 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50"
            >
              {submitting ? "Sending…" : "Submit Enquiry"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ContactPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-stone">Loading…</div>}>
      <ContactFormInner />
    </Suspense>
  );
}
