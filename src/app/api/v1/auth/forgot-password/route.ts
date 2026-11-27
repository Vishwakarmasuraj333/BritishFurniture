import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk } from "@/lib/api-response";
import { checkRateLimit, generateOpaqueToken, hashToken } from "@/lib/security";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import { sendTransactionalEmail } from "@/server/services/email.service";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    checkRateLimit({ key: `forgot:${ip}`, limit: 6, windowMs: 60_000 * 15 });

    const parsed = forgotPasswordSchema.parse(await req.json());
    const email = parsed.email.toLowerCase();
    const user = await db.user.findUnique({ where: { email } });

    if (user && user.status === "ACTIVE") {
      const rawToken = generateOpaqueToken(24);
      await db.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      await sendTransactionalEmail({
        to: user.email,
        subject: "British Furniture — Password Reset Request",
        template: "password_reset",
        bodyText: `Reset your password by visiting:\n${appUrl}/account/reset-password?token=${rawToken}\nThis link expires in 1 hour.`,
        metadata: { userId: user.id },
      });
    }

    // Always return neutral response to prevent account enumeration
    return apiOk({
      sent: true,
      message:
        "If an account exists for that email address, a password reset link has been sent.",
    });
  } catch (err) {
    return apiError(err);
  }
}
