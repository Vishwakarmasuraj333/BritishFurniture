"use client";

import React, { useState } from "react";
import { Wrench, CheckCircle2, ArrowRight, Clock } from "lucide-react";

export default function InstallCalculatorPage() {
  const [desks, setDesks] = useState(4);
  const [chairs, setChairs] = useState(4);
  const [booths, setBooths] = useState(0);
  const [postcode, setPostcode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalUnits = desks + chairs + booths;
  const estimatedHours = Math.max(
    1,
    Math.ceil(desks * 0.75 + chairs * 0.25 + booths * 1.5)
  );

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "INSTALLATION",
          name,
          email,
          subject: `Installation Request (${totalUnits} items · ${postcode.toUpperCase()})`,
          message: `Installation brief submitted via calculator: ${desks} desk(s), ${chairs} chair(s), ${booths} booth/soft-seating unit(s). Site postcode: ${postcode.toUpperCase()}. Estimated fitting time: ~${estimatedHours} hours.`,
          metadata: { desks, chairs, booths, postcode, estimatedHours },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to submit request.");
      } else {
        setSubmittedRef(json.data.enquiry.reference);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10 bf-animate-fade-in">
      <div className="rounded-3xl bg-linen/70 border border-border p-8 sm:p-10">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-burgundy">
          <Wrench className="w-4 h-4" /> Workspace Services
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-charcoal mt-2">
          Installation &amp; Assembly Estimator
        </h1>
        <p className="text-sm sm:text-base text-stone mt-2.5 max-w-2xl leading-relaxed">
          Specify your project quantities to estimate on-site fitting hours and log a confirmed installation quotation request with our Southampton logistics team.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 bg-paper border border-border rounded-3xl p-6 sm:p-8 space-y-6">
          <h2 className="font-serif text-2xl font-semibold text-charcoal">
            Project Quantities
          </h2>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <label htmlFor="calc-desks">Desks &amp; Workstations</label>
              <span className="font-mono font-bold text-burgundy tabular-nums">{desks}</span>
            </div>
            <input
              id="calc-desks"
              type="range"
              min={0}
              max={100}
              value={desks}
              onChange={(e) => setDesks(Number(e.target.value))}
              className="w-full accent-burgundy"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <label htmlFor="calc-chairs">Ergonomic &amp; Conference Chairs</label>
              <span className="font-mono font-bold text-burgundy tabular-nums">{chairs}</span>
            </div>
            <input
              id="calc-chairs"
              type="range"
              min={0}
              max={150}
              value={chairs}
              onChange={(e) => setChairs(Number(e.target.value))}
              className="w-full accent-burgundy"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <label htmlFor="calc-booths">Acoustic Booths &amp; Modular Sofas</label>
              <span className="font-mono font-bold text-burgundy tabular-nums">{booths}</span>
            </div>
            <input
              id="calc-booths"
              type="range"
              min={0}
              max={20}
              value={booths}
              onChange={(e) => setBooths(Number(e.target.value))}
              className="w-full accent-burgundy"
            />
          </div>

          <div className="rounded-2xl bg-charcoal text-ivory p-6 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.18em] text-oak font-semibold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Indicative Fitting Scope
            </p>
            <p className="text-3xl font-serif font-semibold tabular-nums">
              {totalUnits} units · ~{estimatedHours} fitter-hours
            </p>
            <p className="text-xs text-ivory/75 leading-relaxed">
              Formal GBP pricing is confirmed per site access, lift availability, and UK postcode prior to booking.
            </p>
          </div>
        </div>

        <div className="lg:col-span-6 bg-paper border border-border rounded-3xl p-6 sm:p-8 shadow-xs">
          {submittedRef ? (
            <div className="py-12 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-sage mx-auto" />
              <h2 className="font-serif text-3xl font-semibold">Quote Brief Logged</h2>
              <p className="text-sm text-stone">
                Reference{" "}
                <span className="font-mono font-bold text-burgundy bg-linen px-2.5 py-1 rounded">
                  {submittedRef}
                </span>
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmitQuote} className="space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-charcoal">
                Request Confirmed Installation Quote
              </h2>
              <div>
                <label htmlFor="inst-name" className="block text-xs font-medium mb-1">
                  Your Full Name *
                </label>
                <input
                  id="inst-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="inst-email" className="block text-xs font-medium mb-1">
                  Work Email *
                </label>
                <input
                  id="inst-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="inst-postcode" className="block text-xs font-medium mb-1">
                  Installation UK Postcode *
                </label>
                <input
                  id="inst-postcode"
                  type="text"
                  required
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                  placeholder="e.g. EC2A 4NE"
                  className="w-full rounded-xl border border-border bg-ivory px-3.5 py-2.5 text-sm uppercase"
                />
              </div>
              {error && <p className="text-xs text-burgundy font-medium">{error}</p>}
              <button
                type="submit"
                disabled={submitting || totalUnits === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-burgundy text-paper py-3 text-sm font-semibold hover:bg-burgundy-dark disabled:opacity-50"
              >
                {submitting ? "Submitting…" : "Submit Installation Request"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
