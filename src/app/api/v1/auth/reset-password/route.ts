import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { hashPassword, hashToken } from "@/lib/security";
import { resetPasswordSchema } from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  try {
    const parsed = resetPasswordSchema.parse(await req.json());
    const record = await db.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(parsed.token) },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new AppError(400, "INVALID_TOKEN", "Password reset link is invalid or expired.");
    }

    const newHash = await hashPassword(parsed.password);
    await db.$transaction([
      db.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      db.user.update({
        where: { id: record.userId },
        data: { passwordHash: newHash },
      }),
      // Revoke all existing sessions after password reset
      db.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return apiOk({ reset: true });
  } catch (err) {
    return apiError(err);
  }
}
