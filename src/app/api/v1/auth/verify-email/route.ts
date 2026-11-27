import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { hashToken } from "@/lib/security";

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token");
    if (!token) {
      throw new AppError(400, "TOKEN_REQUIRED", "Verification token is required.");
    }

    const record = await db.emailVerificationToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new AppError(400, "INVALID_TOKEN", "Verification link is invalid or expired.");
    }

    await db.$transaction([
      db.emailVerificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      db.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
    ]);

    if (req.headers.get("accept")?.includes("text/html")) {
      return NextResponse.redirect(new URL("/account?verified=1", req.url));
    }

    return apiOk({ verified: true });
  } catch (err) {
    return apiError(err);
  }
}
