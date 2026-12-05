"use client";

import Link from "next/link";
import { ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useCookieConsent } from "@/components/providers/CookieConsentProvider";

export function CookieConsentBanner() {
  const {
    isBannerVisible,
    acceptAll,
    rejectOptional,
    openPreferences,
  } = useCookieConsent();

  if (!isBannerVisible) return null;

  return (
    <aside
      role="region"
      aria-label="Cookie consent notice"
      data-testid="cookie-consent-banner"
      className="fixed bottom-4 left-4 right-4 sm:left-6 sm:right-6 md:max-w-3xl z-40 rounded-2xl bg-paper border border-border shadow-2xl p-5 sm:p-6 text-charcoal bf-animate-fade-up motion-reduce:animate-none"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="hidden sm:flex w-9 h-9 rounded-full bg-burgundy-soft text-burgundy items-center justify-center shrink-0 mt-0.5"
        >
          <ShieldCheck className="w-5 h-5" />
        </span>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="space-y-1.5">
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-charcoal leading-snug">
              We use cookies to make your experience better.
            </h2>
            <p className="text-xs sm:text-sm text-stone leading-relaxed">
              To comply with the e-Privacy directive and UK GDPR, optional cookies stay off until you choose. Read our{" "}
              <Link
                href="/privacy-policy/"
                className="font-semibold text-burgundy underline underline-offset-4 hover:text-burgundy-dark focus-visible:outline-2 focus-visible:outline-burgundy"
              >
                Privacy Policy
              </Link>{" "}
              to learn how we use cookies and protect your data.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void acceptAll()}
              className="rounded-xl bg-burgundy text-white px-4 py-2.5 text-xs sm:text-sm font-semibold hover:bg-burgundy-dark transition-colors focus-visible:outline-2 focus-visible:outline-burgundy"
            >
              Accept All
            </button>
            <button
              type="button"
              onClick={() => void rejectOptional()}
              className="rounded-xl border border-charcoal/30 bg-white text-charcoal px-4 py-2.5 text-xs sm:text-sm font-semibold hover:bg-linen transition-colors focus-visible:outline-2 focus-visible:outline-burgundy"
            >
              Reject Optional Cookies
            </button>
            <button
              type="button"
              onClick={openPreferences}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-ivory text-charcoal px-4 py-2.5 text-xs sm:text-sm font-medium hover:bg-linen transition-colors focus-visible:outline-2 focus-visible:outline-burgundy"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-burgundy" />
              Customize Preferences
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
