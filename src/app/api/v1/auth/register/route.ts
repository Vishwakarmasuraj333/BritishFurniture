import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import {
  GUEST_CART_COOKIE,
  createUserSession,
  getOptionalGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { checkRateLimit, generateOpaqueToken, hashPassword, hashToken } from "@/lib/security";
import { registerSchema } from "@/lib/validation/schemas";
import { mergeGuestCartIntoUserCart } from "@/server/services/cart.service";
import { sendTransactionalEmail } from "@/server/services/email.service";

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const rate = checkRateLimit({
      key: `register:${ip}`,
      limit: 10,
      windowMs: 60_000 * 15,
    });
    if (!rate.allowed) {
      throw new AppError(429, "RATE_LIMITED", "Too many registration attempts. Please try again later.");
    }

    const body = await req.json();
    const parsed = registerSchema.parse(body);
    const email = parsed.email.toLowerCase();

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError(409, "EMAIL_IN_USE", "An account with this email address already exists.");
    }

    const customerRole = await db.role.findUnique({
      where: { code: "CUSTOMER" },
    });
    if (!customerRole) {
      throw new AppError(500, "ROLE_MISSING", "Default customer role is not configured.");
    }

    const passwordHash = await hashPassword(parsed.password);
    const rawVerifyToken = generateOpaqueToken(24);

    const user = await db.user.create({
      data: {
        email,
        passwordHash,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        phone: parsed.phone || null,
        companyName: parsed.companyName || null,
        roleId: customerRole.id,
        emailVerifications: {
          create: {
            tokenHash: hashToken(rawVerifyToken),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        },
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        emailVerifiedAt: true,
      },
    });

    await createUserSession(user.id);

    const guestToken = await getOptionalGuestToken(GUEST_CART_COOKIE);
    await mergeGuestCartIntoUserCart(user.id, guestToken);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    await sendTransactionalEmail({
      to: user.email,
      subject: "Verify your British Furniture account",
      template: "email_verification",
      bodyText: `Welcome to British Furniture, ${user.firstName}.\nPlease verify your email address by visiting:\n${appUrl}/api/v1/auth/verify-email?token=${rawVerifyToken}`,
      metadata: { userId: user.id },
    });

    return apiOk(
      {
        user,
        verificationSent: true,
      },
      201
    );
  } catch (err) {
    return apiError(err);
  }
}
