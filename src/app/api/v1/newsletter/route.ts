import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { checkRateLimit, generateOpaqueToken } from "@/lib/security";
import { newsletterSubscribeSchema } from "@/lib/validation/schemas";
import { getStoreConfig } from "@/server/services/settings.service";
import { sendTransactionalEmail } from "@/server/services/email.service";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const rate = checkRateLimit({ key: `newsletter:${ip}`, limit: 10, windowMs: 60_000 * 15 });
    if (!rate.allowed) {
      throw new AppError(429, "RATE_LIMITED", "Too many requests. Please wait a moment.");
    }

    const body = await req.json();
    if (body?.action === "unsubscribe" && typeof body?.token === "string") {
      const updated = await db.newsletterSubscriber.updateMany({
        where: { unsubscribeToken: body.token },
        data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() },
      });
      return apiOk({ unsubscribed: updated.count > 0 });
    }

    const parsed = newsletterSubscribeSchema.parse(body);
    const email = parsed.email.toLowerCase();

    const existing = await db.newsletterSubscriber.findUnique({ where: { email } });
    const token = existing?.unsubscribeToken ?? generateOpaqueToken(20);

    const subscriber = await db.newsletterSubscriber.upsert({
      where: { email },
      create: {
        email,
        status: "SUBSCRIBED",
        source: parsed.source,
        consentGivenAt: new Date(),
        consentText: "Customer explicitly opted in via storefront form",
        unsubscribeToken: token,
      },
      update: {
        status: "SUBSCRIBED",
        source: parsed.source,
        consentGivenAt: new Date(),
        unsubscribedAt: null,
      },
    });

    const config = await getStoreConfig();
    let validPromoCode: string | null = null;
    if (config.newsletterPromoCode) {
      const coupon = await db.coupon.findUnique({
        where: { code: config.newsletterPromoCode },
      });
      if (coupon && coupon.isActive) {
        validPromoCode = coupon.code;
      }
    }

    await sendTransactionalEmail({
      to: email,
      subject: "Welcome to British Furniture Updates",
      template: "newsletter_welcome",
      bodyText: [
        "Thank you for subscribing to British Furniture.",
        validPromoCode
          ? `Your active welcome code: ${validPromoCode}`
          : "",
        `Unsubscribe anytime using token: ${subscriber.unsubscribeToken}`,
      ]
        .filter(Boolean)
        .join("\n"),
    });

    return apiOk(
      {
        subscribed: true,
        alreadySubscribed: existing?.status === "SUBSCRIBED",
        promoCode: validPromoCode,
      },
      existing ? 200 : 201
    );
  } catch (err) {
    return apiError(err);
  }
}

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("unsubscribe");
    if (!token) {
      throw new AppError(400, "TOKEN_REQUIRED", "Unsubscribe token required.");
    }
    const updated = await db.newsletterSubscriber.updateMany({
      where: { unsubscribeToken: token },
      data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() },
    });
    return apiOk({ unsubscribed: updated.count > 0 });
  } catch (err) {
    return apiError(err);
  }
}
