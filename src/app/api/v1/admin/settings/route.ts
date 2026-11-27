import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiError, apiOk } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { recordAuditLog } from "@/server/services/audit.service";
import {
  getStoreConfig,
  upsertStoreSetting,
} from "@/server/services/settings.service";

export async function GET() {
  try {
    await requireStaffPermission(PERMISSIONS.SETTINGS_READ);
    const config = await getStoreConfig();
    const env = getEnv();
    return apiOk({
      config,
      integrations: {
        paymentProvider: env.PAYMENT_PROVIDER,
        stripeConfigured: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET),
        emailProvider: env.EMAIL_PROVIDER,
        storageProvider: env.STORAGE_PROVIDER,
        redisConfigured: Boolean(env.REDIS_URL),
      },
    });
  } catch (err) {
    return apiError(err);
  }
}

const settingsUpdateSchema = z.object({
  storeName: z.string().trim().min(2).max(120).optional(),
  supportPhone: z.string().trim().min(5).max(30).optional(),
  supportEmail: z.string().trim().email().optional(),
  address: z.string().trim().min(5).max(300).optional(),
  freeDeliveryThresholdPence: z.number().int().min(0).max(5_000_000).optional(),
  returnWindowDays: z.number().int().min(0).max(365).optional(),
  announcementEnabled: z.boolean().optional(),
  announcementText: z.string().trim().max(240).optional(),
  newsletterPopupEnabled: z.boolean().optional(),
  newsletterPopupTitle: z.string().trim().max(160).optional(),
  newsletterPopupDescription: z.string().trim().max(400).optional(),
  newsletterPromoCode: z.string().trim().max(40).nullable().optional(),
  maintenanceMode: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.SETTINGS_WRITE);
    const parsed = settingsUpdateSchema.parse(await req.json());

    const mapping: Array<[string, unknown, string]> = [
      ["store_name", parsed.storeName, "general"],
      ["support_phone", parsed.supportPhone, "contact"],
      ["support_email", parsed.supportEmail, "contact"],
      ["address", parsed.address, "contact"],
      ["free_delivery_threshold_pence", parsed.freeDeliveryThresholdPence, "shipping"],
      ["return_window_days", parsed.returnWindowDays, "policies"],
      ["announcement_enabled", parsed.announcementEnabled, "cms"],
      ["announcement_text", parsed.announcementText, "cms"],
      ["newsletter_popup_enabled", parsed.newsletterPopupEnabled, "promotions"],
      ["newsletter_popup_title", parsed.newsletterPopupTitle, "promotions"],
      ["newsletter_popup_description", parsed.newsletterPopupDescription, "promotions"],
      ["newsletter_promo_code", parsed.newsletterPromoCode, "promotions"],
      ["maintenance_mode", parsed.maintenanceMode, "general"],
    ];

    for (const [key, value, category] of mapping) {
      if (value !== undefined) {
        await upsertStoreSetting({
          key,
          value,
          category,
          updatedById: actor.id,
        });
      }
    }

    await recordAuditLog({
      actorId: actor.id,
      action: "STORE_SETTINGS_UPDATED",
      entityType: "StoreSetting",
      entityId: "global",
      afterData: parsed,
    });

    revalidatePath("/");
    return apiOk({ config: await getStoreConfig() });
  } catch (err) {
    return apiError(err);
  }
}
