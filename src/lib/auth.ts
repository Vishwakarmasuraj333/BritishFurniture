import { cookies, headers } from "next/headers";
import { StaffRoleCode, UserStatus } from "@prisma/client";
import { db } from "./db";
import { getEnv } from "./env";
import { generateOpaqueToken, hashToken } from "./security";
import {
  PermissionKey,
  isStaffRole,
  roleHasPermission,
} from "./permissions";
import { AppError } from "./api-response";

export const GUEST_CART_COOKIE = "bf_guest_cart";
export const GUEST_WISHLIST_COOKIE = "bf_guest_wishlist";

export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  companyName: string | null;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  roleCode: StaffRoleCode;
  roleName: string;
  permissions: string[];
  sessionId: string;
}

export async function createUserSession(userId: string) {
  const env = getEnv();
  const hdrs = await headers();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(
    Date.now() + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  const ipAddress =
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    null;
  const userAgent = hdrs.get("user-agent")?.slice(0, 300) ?? null;

  await db.session.create({
    data: {
      tokenHash,
      userId,
      ipAddress,
      userAgent,
      expiresAt,
    },
  });

  const isHttpsProd =
    env.NODE_ENV === "production" &&
    env.NEXT_PUBLIC_APP_URL.startsWith("https://");

  const cookieStore = await cookies();
  cookieStore.set(env.SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsProd,
    path: "/",
    expires: expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function destroyCurrentSession() {
  const env = getEnv();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(env.SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await db.session
      .updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => undefined);
  }
  cookieStore.delete(env.SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const env = getEnv();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(env.SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await db.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  if (
    !session ||
    session.revokedAt !== null ||
    session.expiresAt < new Date() ||
    session.user.status !== "ACTIVE"
  ) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    firstName: session.user.firstName,
    lastName: session.user.lastName,
    phone: session.user.phone,
    companyName: session.user.companyName,
    status: session.user.status,
    emailVerifiedAt: session.user.emailVerifiedAt,
    roleCode: session.user.role.code,
    roleName: session.user.role.name,
    permissions: session.user.role.permissions.map((rp) => rp.permission.key),
    sessionId: session.id,
  };
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication is required.");
  }
  return user;
}

export async function requireStaffPermission(
  permission: PermissionKey
): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser();
  if (!isStaffRole(user.roleCode)) {
    throw new AppError(403, "FORBIDDEN", "Staff access is required.");
  }
  if (!roleHasPermission(user.roleCode, permission, user.permissions)) {
    throw new AppError(
      403,
      "INSUFFICIENT_PERMISSIONS",
      "You do not have permission to perform this action."
    );
  }
  return user;
}

export async function verifySameOriginRequest(): Promise<void> {
  const hdrs = await headers();
  const fetchSite = hdrs.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new AppError(403, "CSRF_REJECTED", "Cross-site request rejected.");
  }
  const origin = hdrs.get("origin");
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host");
  if (!origin || !host) return;
  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      throw new AppError(403, "CSRF_REJECTED", "Cross-origin request rejected.");
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(403, "CSRF_REJECTED", "Invalid request origin.");
  }
}

export async function getOrCreateGuestToken(cookieName: string): Promise<string> {
  const env = getEnv();
  const cookieStore = await cookies();
  const existing = cookieStore.get(cookieName)?.value;
  if (existing && existing.length >= 16) return existing;

  const created = generateOpaqueToken(24);
  cookieStore.set(cookieName, created, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      env.NODE_ENV === "production" &&
      env.NEXT_PUBLIC_APP_URL.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return created;
}

export async function getOptionalGuestToken(
  cookieName: string
): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(cookieName)?.value ?? null;
}
