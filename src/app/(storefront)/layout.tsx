import React from "react";
import { StoreHeader } from "@/components/layout/StoreHeader";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { CookieConsentProvider } from "@/components/providers/CookieConsentProvider";
import { NewsletterPopup } from "@/components/storefront/NewsletterPopup";
import { getNavigationCategories } from "@/server/services/catalogue.service";
import { getStoreConfig } from "@/server/services/settings.service";
import { getServerCookieConsent } from "@/lib/server-consent";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const env = getEnv();
  const [categories, config, initialConsent] = await Promise.all([
    getNavigationCategories().catch(() => []),
    getStoreConfig(),
    getServerCookieConsent(),
  ]);

  return (
    <CookieConsentProvider
      initialConsent={initialConsent}
      ga4MeasurementId={env.NEXT_PUBLIC_GA4_MEASUREMENT_ID}
      metaPixelId={env.NEXT_PUBLIC_META_PIXEL_ID}
    >
      <div className="min-h-screen flex flex-col bg-ivory text-charcoal">
        <StoreHeader
          categories={categories}
          announcementEnabled={config.announcementEnabled}
          announcementText={config.announcementText}
          supportPhone={config.supportPhone}
        />

        <main id="main-content" className="flex-1">
          {children}
        </main>

        <StoreFooter
          supportPhone={config.supportPhone}
          supportEmail={config.supportEmail}
          address={config.address}
        />

        <CartDrawer />

        <NewsletterPopup
          enabled={config.newsletterPopupEnabled}
          title={config.newsletterPopupTitle}
          description={config.newsletterPopupDescription}
          promoCode={config.newsletterPromoCode}
        />
      </div>
    </CookieConsentProvider>
  );
}
