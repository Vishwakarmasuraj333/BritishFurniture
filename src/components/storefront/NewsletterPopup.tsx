"use client";

import React, { useEffect, useState } from "react";
import { X, CheckCircle2 } from "lucide-react";

interface NewsletterPopupProps {
  enabled: boolean;
  title: string;
  description: string;
  promoCode: string | null;
}

const DISMISS_STORAGE_KEY = "bf_newsletter_popup_dismissed_v2";

function renderHighlightedTitle(text: string) {
  const parts = text.split(/(\d+%)/g);
  return parts.map((part, i) =>
    /^\d+%$/.test(part) ? (
      <span key={i} className="text-[#E5392A] font-bold">
        {part}
      </span>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export function NewsletterPopup({
  enabled,
  title,
  description,
}: NewsletterPopupProps) {
  const [open, setOpen] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successCode, setSuccessCode] = useState<string | null>(null);
  const [subscribedDone, setSubscribedDone] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    try {
      if (localStorage.getItem(DISMISS_STORAGE_KEY) === "1") return;
    } catch {
      return;
    }

    const timer = setTimeout(() => {
      setOpen(true);
    }, 120);

    return () => clearTimeout(timer);
  }, [enabled]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function handleClose() {
    if (dontShowAgain) {
      try {
        localStorage.setItem(DISMISS_STORAGE_KEY, "1");
      } catch {
        // ignore
      }
    }
    setOpen(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          source: "popup",
          consent: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to subscribe right now.");
      } else {
        setSubscribedDone(true);
        setSuccessCode(json.data?.promoCode ?? null);
        try {
          localStorage.setItem(DISMISS_STORAGE_KEY, "1");
        } catch {
          // ignore
        }
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/70 backdrop-blur-[2px] p-4 bf-animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="newsletter-modal-title"
    >
      <div className="group relative w-full max-w-3xl bg-white shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 bf-animate-pop-in">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close newsletter invitation"
          className="absolute top-3.5 right-3.5 z-20 w-9 h-9 bg-[#111111] text-white hover:bg-burgundy hover:scale-105 transition-all duration-200 flex items-center justify-center shadow-sm"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="md:col-span-7 p-8 sm:p-11 flex flex-col justify-center text-center bg-white">
          <h2
            id="newsletter-modal-title"
            className="text-2xl sm:text-3xl font-medium text-charcoal leading-snug mb-3"
          >
            {renderHighlightedTitle(title)}
          </h2>

          <p className="text-sm text-stone mb-6 leading-relaxed max-w-sm mx-auto">
            {description}
          </p>

          {subscribedDone ? (
            <div className="rounded-lg bg-ivory border border-border p-5 text-sm text-charcoal">
              <div className="flex items-center justify-center gap-2 font-semibold text-sage mb-1">
                <CheckCircle2 className="w-4 h-4" />
                Thank you for subscribing
              </div>
              {successCode ? (
                <p className="text-stone">
                  Apply code{" "}
                  <span className="font-mono font-bold text-burgundy bg-paper px-2 py-0.5 rounded border border-border">
                    {successCode}
                  </span>{" "}
                  at checkout.
                </p>
              ) : (
                <p className="text-stone">
                  You are now subscribed to British Furniture arrivals and trade news.
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 max-w-sm w-full mx-auto" noValidate>
              <div>
                <label htmlFor="popup-newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="popup-newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full border border-border bg-white px-4 py-3 text-sm text-center text-charcoal placeholder:text-stone/65 focus:border-burgundy focus:outline-none transition-colors"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs text-burgundy font-medium">
                  {error}
                </p>
              )}

              <div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bf-shine-surface inline-flex items-center justify-center rounded-md bg-burgundy text-white text-sm font-semibold py-2.5 px-8 hover:bg-burgundy-dark hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 disabled:opacity-60 shadow-xs"
                >
                  {submitting ? "Subscribing…" : "Subscribe"}
                </button>
              </div>

              <label className="flex items-center justify-center gap-2 pt-2 text-xs text-charcoal cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={(e) => setDontShowAgain(e.target.checked)}
                  className="rounded border-charcoal/50 text-burgundy accent-burgundy"
                />
                <span>
                  Don&apos;t show this popup<span className="sr-only"> again</span>
                </span>
              </label>
            </form>
          )}
        </div>

        <div className="bf-shine-surface hidden md:block md:col-span-5 bg-white relative overflow-hidden min-h-[380px]">
          <img
            src="/images/banners/newsletter-chair.jpg?v=2"
            alt="British Furniture sculpted lounge chair"
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover object-left transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        </div>
      </div>
    </div>
  );
}
