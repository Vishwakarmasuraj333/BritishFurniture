"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Lock, Check, Shield } from "lucide-react";
import {
  COOKIE_CATEGORY_META,
  COOKIE_INVENTORY,
  type OptionalCategoryInput,
  createDefaultOptionalCategories,
} from "@/lib/cookie-consent";
import { useCookieConsent } from "@/components/providers/CookieConsentProvider";

export function CookiePreferencesModal() {
  const {
    consent,
    hasValidConsent,
    isPreferencesOpen,
    ga4Configured,
    metaPixelConfigured,
    acceptAll,
    rejectOptional,
    savePreferences,
    withdrawConsent,
    closePreferences,
  } = useCookieConsent();

  if (!isPreferencesOpen) return null;

  return (
    <CookiePreferencesDialogBody
      key={`${consent?.updatedAt ?? "initial"}-${consent?.status ?? "none"}`}
      initialDraft={
        hasValidConsent && consent
          ? {
              functional: consent.categories.functional,
              analytics: consent.categories.analytics,
              marketing: consent.categories.marketing,
            }
          : createDefaultOptionalCategories()
      }
      consent={consent}
      hasValidConsent={hasValidConsent}
      ga4Configured={ga4Configured}
      metaPixelConfigured={metaPixelConfigured}
      acceptAll={acceptAll}
      rejectOptional={rejectOptional}
      savePreferences={savePreferences}
      withdrawConsent={withdrawConsent}
      closePreferences={closePreferences}
    />
  );
}

interface DialogBodyProps {
  initialDraft: OptionalCategoryInput;
  consent: ReturnType<typeof useCookieConsent>["consent"];
  hasValidConsent: boolean;
  ga4Configured: boolean;
  metaPixelConfigured: boolean;
  acceptAll: () => Promise<void>;
  rejectOptional: () => Promise<void>;
  savePreferences: (categories: OptionalCategoryInput) => Promise<void>;
  withdrawConsent: () => Promise<void>;
  closePreferences: () => void;
}

function CookiePreferencesDialogBody({
  initialDraft,
  consent,
  hasValidConsent,
  ga4Configured,
  metaPixelConfigured,
  acceptAll,
  rejectOptional,
  savePreferences,
  withdrawConsent,
  closePreferences,
}: DialogBodyProps) {
  const [draft, setDraft] = useState<OptionalCategoryInput>(initialDraft);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePreferences();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closePreferences]);

  function toggleCategory(key: "functional" | "analytics" | "marketing") {
    setDraft((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/70 backdrop-blur-[2px] p-4 bf-animate-fade-in motion-reduce:animate-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-prefs-title"
      data-testid="cookie-preferences-modal"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-paper border border-border rounded-2xl shadow-2xl overflow-hidden bf-animate-pop-in motion-reduce:animate-none">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-border bg-white">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-semibold text-burgundy">
              <Shield className="w-3.5 h-3.5" /> Privacy &amp; Cookie Settings
            </p>
            <h2
              id="cookie-prefs-title"
              className="font-serif text-2xl font-semibold text-charcoal"
            >
              Manage Cookie Preferences
            </h2>
            <p className="text-xs text-stone leading-relaxed">
              Choose which optional categories you permit on British Furniture. Optional cookies remain off unless you opt in.{" "}
              <Link
                href="/privacy-policy/"
                onClick={closePreferences}
                className="font-semibold text-burgundy underline underline-offset-4 hover:text-burgundy-dark"
              >
                Read Privacy Policy
              </Link>
            </p>
          </div>

          <button
            type="button"
            onClick={closePreferences}
            aria-label="Close cookie preferences"
            className="p-2 rounded-lg border border-border text-charcoal hover:bg-linen transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Toggles */}
        <div className="overflow-y-auto px-6 py-5 space-y-4">
          {consent && hasValidConsent && (
            <div className="rounded-xl bg-ivory border border-border px-4 py-3 text-xs text-stone flex flex-wrap items-center justify-between gap-2">
              <span>
                Current consent status:{" "}
                <strong className="text-charcoal">
                  {consent.status.replace("_", " ")}
                </strong>{" "}
                · Policy v{consent.version}
              </span>
              <span>
                Updated {new Date(consent.updatedAt).toLocaleDateString("en-GB")}
              </span>
            </div>
          )}

          {COOKIE_CATEGORY_META.map((cat) => {
            const isRequired = cat.required;
            const enabled = isRequired
              ? true
              : draft[cat.key as "functional" | "analytics" | "marketing"];
            const categoryCookies = COOKIE_INVENTORY.filter(
              (c) => c.category === cat.key
            );

            let integrationNote: string | null = null;
            if (cat.key === "analytics" && !ga4Configured) {
              integrationNote =
                "No third-party analytics script is active in this environment unless configured via NEXT_PUBLIC_GA4_MEASUREMENT_ID.";
            } else if (cat.key === "marketing" && !metaPixelConfigured) {
              integrationNote =
                "No third-party marketing pixel is active in this environment unless configured via NEXT_PUBLIC_META_PIXEL_ID.";
            }

            return (
              <div
                key={cat.key}
                className="rounded-xl border border-border bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-charcoal flex items-center gap-2">
                      {cat.title}
                      {isRequired && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-burgundy-soft text-burgundy px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                          <Lock className="w-3 h-3" /> Always Active
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-stone leading-relaxed">
                      {cat.summary}
                    </p>
                  </div>

                  {!isRequired ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`Toggle ${cat.title} cookies`}
                      onClick={() =>
                        toggleCategory(
                          cat.key as "functional" | "analytics" | "marketing"
                        )
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-burgundy ${
                        enabled ? "bg-burgundy" : "bg-stone/30"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                          enabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  ) : (
                    <span
                      aria-label="Strictly Necessary always active"
                      className="inline-flex items-center justify-center h-6 w-11 rounded-full bg-sage/15 text-sage shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                {integrationNote && (
                  <p className="text-[11px] text-stone/85 bg-ivory rounded-lg px-3 py-1.5 border border-border/60">
                    {integrationNote}
                  </p>
                )}

                {categoryCookies.length > 0 && (
                  <ul className="space-y-1 pt-1 border-t border-border/50 text-[11px] text-stone">
                    {categoryCookies.map((item) => (
                      <li key={item.name} className="flex flex-wrap justify-between gap-x-3">
                        <span className="font-mono font-medium text-charcoal">
                          {item.name}
                        </span>
                        <span>
                          {item.provider} · {item.retention}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-border bg-ivory flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void rejectOptional()}
              className="rounded-xl border border-charcoal/30 bg-white text-charcoal px-4 py-2 text-xs font-semibold hover:bg-linen transition-colors"
            >
              Reject Optional Cookies
            </button>
            {hasValidConsent && (
              <button
                type="button"
                onClick={() => void withdrawConsent()}
                className="rounded-xl border border-burgundy/40 bg-white text-burgundy px-4 py-2 text-xs font-semibold hover:bg-burgundy-soft transition-colors"
              >
                Withdraw Consent
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void savePreferences(draft)}
              className="rounded-xl border border-burgundy bg-white text-burgundy px-4 py-2 text-xs font-semibold hover:bg-burgundy-soft transition-colors"
            >
              Save Preferences
            </button>
            <button
              type="button"
              onClick={() => void acceptAll()}
              className="rounded-xl bg-burgundy text-white px-4 py-2 text-xs font-semibold hover:bg-burgundy-dark transition-colors"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
