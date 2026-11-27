import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import {
  GUEST_CART_COOKIE,
  createUserSession,
  getOptionalGuestToken,
  verifySameOriginRequest,
} from "@/lib/auth";
import { checkRateLimit, verifyPassword } from "@/lib/security";
import { loginSchema } from "@/lib/validation/schemas";
import { mergeGuestCartIntoUserCart } from "@/server/services/cart.service";

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const email = parsed.email.toLowerCase();

    const rate = checkRateLimit({
      key: `login:${ip}:${email}`,
      limit: 8,
      windowMs: 60_000 * 10,
    });
    if (!rate.allowed) {
      throw new AppError(
        429,
        "RATE_LIMITED",
        `Too many sign-in attempts. Try again in ${rate.retryAfterSeconds}s.`
      );
    }

    const user = await db.user.findUnique({
      where: { email },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } },
        },
      },
    });

    if (!user || !(await verifyPassword(user.passwordHash, parsed.password))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    if (user.status !== "ACTIVE") {
      throw new AppError(
        403,
        "ACCOUNT_DISABLED",
        "This account is currently suspended. Please contact customer support."
      );
    }

    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await createUserSession(user.id);

    const guestToken = await getOptionalGuestToken(GUEST_CART_COOKIE);
    await mergeGuestCartIntoUserCart(user.id, guestToken);

    return apiOk({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roleCode: user.role.code,
        roleName: user.role.name,
        emailVerifiedAt: user.emailVerifiedAt,
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
