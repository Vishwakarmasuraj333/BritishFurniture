import { cache } from "react";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export interface DeliveryMethodOption {
  id: "standard" | "express" | "white_glove";
  name: string;
  description: string;
  pricePence: number;
  freeOverPence: number | null;
  estimatedDays: string;
}

export interface StorePublicConfig {
  storeName: string;
  tagline: string;
  supportPhone: string;
  supportEmail: string;
  address: string;
  currency: "GBP";
  vatRateBps: number;
  pricesIncludeVat: boolean;
  freeDeliveryThresholdPence: number;
  returnWindowDays: number;
  maintenanceMode: boolean;
  announcementText: string;
  announcementEnabled: boolean;
  newsletterPopupEnabled: boolean;
  newsletterPopupTitle: string;
  newsletterPopupDescription: string;
  newsletterPromoCode: string | null;
  deliveryMethods: DeliveryMethodOption[];
}

export const DEFAULT_STORE_CONFIG: StorePublicConfig = {
  storeName: "British Furniture",
  tagline: "Commercial & Workspace Furniture Crafted for Modern Britain",
  supportPhone: "03303209609",
  supportEmail: "trade@britishfurniture.co.uk",
  address: "12 Shirley Road, Southampton, SO15 3EU, United Kingdom",
  currency: "GBP",
  vatRateBps: 2000,
  pricesIncludeVat: true,
  freeDeliveryThresholdPence: 25000, // £250.00 (configurable in admin; replaces legacy $99 placeholder)
  returnWindowDays: 30, // Configurable in admin (client to confirm 30 vs 90 day policy)
  maintenanceMode: false,
  announcementText:
    "Free UK Mainland Delivery on Orders Over £250 · Dedicated Trade Support: 03303209609",
  announcementEnabled: true,
  newsletterPopupEnabled: true,
  newsletterPopupTitle: "Get 25% Discount",
  newsletterPopupDescription:
    "Subscribe to the British Furniture mailing list to receive updates on new arrivals, special offers and our promotions.",
  newsletterPromoCode: "WELCOME10",
  deliveryMethods: [
    {
      id: "standard",
      name: "Standard UK Mainland Delivery",
      description: "Kerbside or ground-floor delivery (3–5 working days)",
      pricePence: 1995,
      freeOverPence: 25000,
      estimatedDays: "3–5 working days",
    },
    {
      id: "express",
      name: "Next-Day Priority Courier",
      description: "Dispatched same day on in-stock items ordered before 2pm",
      pricePence: 3995,
      freeOverPence: null,
      estimatedDays: "1–2 working days",
    },
    {
      id: "white_glove",
      name: "Two-Person Room-of-Choice & Assembly",
      description:
        "Delivered to your room, unpacked, assembled, and packaging removed",
      pricePence: 8900,
      freeOverPence: null,
      estimatedDays: "5–7 working days",
    },
  ],
};

export const getStoreConfig = cache(async (): Promise<StorePublicConfig> => {
  try {
    const rows = await db.storeSetting.findMany();
    const map = new Map<string, unknown>();
    for (const r of rows) {
      map.set(r.key, r.value);
    }
    const str = (k: string, fallback: string) =>
      typeof map.get(k) === "string" ? (map.get(k) as string) : fallback;
    const num = (k: string, fallback: number) =>
      typeof map.get(k) === "number" ? (map.get(k) as number) : fallback;
    const bool = (k: string, fallback: boolean) =>
      typeof map.get(k) === "boolean" ? (map.get(k) as boolean) : fallback;

    const freeOver = num(
      "free_delivery_threshold_pence",
      DEFAULT_STORE_CONFIG.freeDeliveryThresholdPence
    );
    const customMethods = map.get("delivery_methods");
    const deliveryMethods = Array.isArray(customMethods)
      ? (customMethods as DeliveryMethodOption[])
      : DEFAULT_STORE_CONFIG.deliveryMethods.map((m) =>
          m.id === "standard" ? { ...m, freeOverPence: freeOver } : m
        );

    return {
      storeName: str("store_name", DEFAULT_STORE_CONFIG.storeName),
      tagline: str("tagline", DEFAULT_STORE_CONFIG.tagline),
      supportPhone: str("support_phone", DEFAULT_STORE_CONFIG.supportPhone),
      supportEmail: str("support_email", DEFAULT_STORE_CONFIG.supportEmail),
      address: str("address", DEFAULT_STORE_CONFIG.address),
      currency: "GBP",
      vatRateBps: num("vat_rate_bps", DEFAULT_STORE_CONFIG.vatRateBps),
      pricesIncludeVat: bool(
        "prices_include_vat",
        DEFAULT_STORE_CONFIG.pricesIncludeVat
      ),
      freeDeliveryThresholdPence: freeOver,
      returnWindowDays: num(
        "return_window_days",
        DEFAULT_STORE_CONFIG.returnWindowDays
      ),
      maintenanceMode: bool("maintenance_mode", false),
      announcementText: str(
        "announcement_text",
        DEFAULT_STORE_CONFIG.announcementText
      ),
      announcementEnabled: bool("announcement_enabled", true),
      newsletterPopupEnabled: bool("newsletter_popup_enabled", true),
      newsletterPopupTitle: str(
        "newsletter_popup_title",
        DEFAULT_STORE_CONFIG.newsletterPopupTitle
      ),
      newsletterPopupDescription: str(
        "newsletter_popup_description",
        DEFAULT_STORE_CONFIG.newsletterPopupDescription
      ),
      newsletterPromoCode:
        map.get("newsletter_promo_code") === null
          ? null
          : str(
              "newsletter_promo_code",
              DEFAULT_STORE_CONFIG.newsletterPromoCode ?? ""
            ) || null,
      deliveryMethods,
    };
  } catch {
    return DEFAULT_STORE_CONFIG;
  }
});

export async function upsertStoreSetting(params: {
  key: string;
  value: unknown;
  category?: string;
  description?: string;
  updatedById?: string;
}) {
  return db.storeSetting.upsert({
    where: { key: params.key },
    create: {
      key: params.key,
      value: params.value as Prisma.InputJsonValue,
      category: params.category ?? "general",
      description: params.description,
      updatedById: params.updatedById,
    },
    update: {
      value: params.value as Prisma.InputJsonValue,
      ...(params.category ? { category: params.category } : {}),
      ...(params.description ? { description: params.description } : {}),
      updatedById: params.updatedById,
    },
  });
}
