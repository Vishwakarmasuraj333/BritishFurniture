"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Script from "next/script";
import {
  type ConsentStatus,
  type CookieCategoryKey,
  type CookieConsentRecord,
  type FunctionalPrefs,
  type OptionalCategoryInput,
  clearDisallowedOptionalCookies,
  createConsentRecord,
  createDefaultOptionalCategories,
  hasCategoryConsent,
  isConsentRecordValid,
  readClientConsentCookie,
  readFunctionalPrefsCookie,
  writeClientConsentCookie,
  writeFunctionalPrefsCookie,
} from "@/lib/cookie-consent";
import { CookieConsentBanner } from "@/components/privacy/CookieConsentBanner";
import { CookiePreferencesModal } from "@/components/privacy/CookiePreferencesModal";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

interface CookieConsentContextValue {
  consent: CookieConsentRecord | null;
  functionalPrefs: FunctionalPrefs | null;
  hasValidConsent: boolean;
  isBannerVisible: boolean;
  isPreferencesOpen: boolean;
  ga4Configured: boolean;
  metaPixelConfigured: boolean;
  hasConsentFor: (category: CookieCategoryKey) => boolean;
  updateFunctionalPrefs: (prefs: Omit<FunctionalPrefs, "updatedAt">) => void;
  acceptAll: () => Promise<void>;
  rejectOptional: () => Promise<void>;
  savePreferences: (categories: OptionalCategoryInput) => Promise<void>;
  withdrawConsent: () => Promise<void>;
  openPreferences: () => void;
  closePreferences: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(
  null
);

interface CookieConsentProviderProps {
  initialConsent: CookieConsentRecord | null;
  ga4MeasurementId?: string;
  metaPixelId?: string;
  children: React.ReactNode;
}

export function CookieConsentProvider({
  initialConsent,
  ga4MeasurementId = "",
  metaPixelId = "",
  children,
}: CookieConsentProviderProps) {
  const [consent, setConsent] = useState<CookieConsentRecord | null>(() =>
    isConsentRecordValid(initialConsent) ? initialConsent : null
  );
  const [functionalPrefs, setFunctionalPrefs] = useState<FunctionalPrefs | null>(
    null
  );
  const [hydrated, setHydrated] = useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const cleanGa4Id = ga4MeasurementId.trim();
  const cleanMetaId = metaPixelId.trim();

  // Reconcile client cookie on mount and clean any disallowed optional cookies immediately.
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const clientRecord = readClientConsentCookie();
      const activeRecord = clientRecord ?? (isConsentRecordValid(initialConsent) ? initialConsent : null);
      setConsent(activeRecord);
      clearDisallowedOptionalCookies(activeRecord);
      setFunctionalPrefs(
        hasCategoryConsent(activeRecord, "functional")
          ? readFunctionalPrefsCookie()
          : null
      );
      setHydrated(true);
    });
    return () => cancelAnimationFrame(raf);
  }, [initialConsent]);

  const analyticsConsented = hasCategoryConsent(consent, "analytics");
  const marketingConsented = hasCategoryConsent(consent, "marketing");

  // Enforce script runtime flags and Consent Mode updates whenever consent changes.
  useEffect(() => {
    clearDisallowedOptionalCookies(consent);

    if (typeof window === "undefined") return;
    if (cleanGa4Id) {
      window[`ga-disable-${cleanGa4Id}`] = !analyticsConsented;
      if (typeof window.gtag === "function") {
        window.gtag("consent", "update", {
          analytics_storage: analyticsConsented ? "granted" : "denied",
          ad_storage: marketingConsented ? "granted" : "denied",
          ad_user_data: marketingConsented ? "granted" : "denied",
          ad_personalization: marketingConsented ? "granted" : "denied",
        });
      }
    }

    if (cleanMetaId && typeof window.fbq === "function") {
      window.fbq("consent", marketingConsented ? "grant" : "revoke");
    }
  }, [consent, cleanGa4Id, cleanMetaId, analyticsConsented, marketingConsented]);

  const updateFunctionalPrefs = useCallback(
    (prefs: Omit<FunctionalPrefs, "updatedAt">) => {
      const saved = writeFunctionalPrefsCookie(consent, prefs);
      setFunctionalPrefs(saved);
    },
    [consent]
  );

  const persistConsent = useCallback(
    async (categories: OptionalCategoryInput, status: ConsentStatus) => {
      const nextRecord = createConsentRecord(categories, status);
      setConsent(nextRecord);
      writeClientConsentCookie(nextRecord);
      clearDisallowedOptionalCookies(nextRecord);
      if (hasCategoryConsent(nextRecord, "functional")) {
        const current = readFunctionalPrefsCookie();
        const saved =
          current ??
          writeFunctionalPrefsCookie(nextRecord, {
            preferredSort: "featured",
            preferredInStockOnly: false,
          });
        setFunctionalPrefs(saved);
      } else {
        setFunctionalPrefs(null);
      }

      try {
        const res = await fetch("/api/v1/privacy/consent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            categories: {
              functional: nextRecord.categories.functional,
              analytics: nextRecord.categories.analytics,
              marketing: nextRecord.categories.marketing,
            },
          }),
        });
        if (res.ok) {
          const json = await res.json();
          if (isConsentRecordValid(json.data?.consent)) {
            setConsent(json.data.consent);
          }
        }
      } catch {
        // First-party client cookie already persisted; gracefully ignore offline sync failures.
      }
    },
    []
  );

  const acceptAll = useCallback(async () => {
    await persistConsent(
      { functional: true, analytics: true, marketing: true },
      "accepted_all"
    );
    setIsPreferencesOpen(false);
  }, [persistConsent]);

  const rejectOptional = useCallback(async () => {
    await persistConsent(createDefaultOptionalCategories(), "rejected_optional");
    setIsPreferencesOpen(false);
  }, [persistConsent]);

  const savePreferences = useCallback(
    async (categories: OptionalCategoryInput) => {
      const status: ConsentStatus =
        categories.functional && categories.analytics && categories.marketing
          ? "accepted_all"
          : !categories.functional && !categories.analytics && !categories.marketing
          ? "rejected_optional"
          : "custom";
      await persistConsent(categories, status);
      setIsPreferencesOpen(false);
    },
    [persistConsent]
  );

  const withdrawConsent = useCallback(async () => {
    await persistConsent(createDefaultOptionalCategories(), "withdrawn");
    setIsPreferencesOpen(false);
  }, [persistConsent]);

  const openPreferences = useCallback(() => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      lastTriggerRef.current = document.activeElement;
    }
    setIsPreferencesOpen(true);
  }, []);

  const closePreferences = useCallback(() => {
    setIsPreferencesOpen(false);
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, []);

  const hasValidConsent = isConsentRecordValid(consent);
  const isBannerVisible = hydrated && !hasValidConsent && !isPreferencesOpen;

  const hasConsentFor = useCallback(
    (category: CookieCategoryKey) => hasCategoryConsent(consent, category),
    [consent]
  );

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      consent,
      functionalPrefs,
      hasValidConsent,
      isBannerVisible,
      isPreferencesOpen,
      ga4Configured: Boolean(cleanGa4Id),
      metaPixelConfigured: Boolean(cleanMetaId),
      hasConsentFor,
      updateFunctionalPrefs,
      acceptAll,
      rejectOptional,
      savePreferences,
      withdrawConsent,
      openPreferences,
      closePreferences,
    }),
    [
      consent,
      functionalPrefs,
      hasValidConsent,
      isBannerVisible,
      isPreferencesOpen,
      cleanGa4Id,
      cleanMetaId,
      hasConsentFor,
      updateFunctionalPrefs,
      acceptAll,
      rejectOptional,
      savePreferences,
      withdrawConsent,
      openPreferences,
      closePreferences,
    ]
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}

      {/* Strictly gated Google Analytics 4 loader: only mounts when ID configured AND Analytics consent granted */}
      {Boolean(cleanGa4Id) && analyticsConsented && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGa4Id)}`}
            strategy="afterInteractive"
          />
          <Script id="bf-ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('consent','default',{analytics_storage:'granted',ad_storage:'${marketingConsented ? "granted" : "denied"}',ad_user_data:'denied',ad_personalization:'denied'});gtag('config',${JSON.stringify(cleanGa4Id)},{anonymize_ip:true});`}
          </Script>
        </>
      )}

      {/* Strictly gated Meta Pixel loader: only mounts when ID configured AND Marketing consent granted */}
      {Boolean(cleanMetaId) && marketingConsented && (
        <Script id="bf-meta-pixel-init" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('consent','grant');fbq('init',${JSON.stringify(cleanMetaId)});fbq('track','PageView');`}
        </Script>
      )}

      <CookieConsentBanner />
      <CookiePreferencesModal />
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error("useCookieConsent must be used inside CookieConsentProvider");
  }
  return ctx;
}

export function useOptionalCookieConsent() {
  return useContext(CookieConsentContext);
}
