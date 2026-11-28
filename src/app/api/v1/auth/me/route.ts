import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  apiError,
  apiOk,
  isDatabaseUnavailableError,
} from "@/lib/api-response";
import {
  getCurrentUser,
  requireAuthenticatedUser,
  verifySameOriginRequest,
} from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return apiOk({ user: null });
    return apiOk({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        companyName: user.companyName,
        emailVerifiedAt: user.emailVerifiedAt,
        roleCode: user.roleCode,
        roleName: user.roleName,
        permissions: user.permissions,
      },
    });
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return apiOk({ user: null });
    }
    return apiError(err);
  }
}

const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  companyName: z.string().trim().max(120).optional().or(z.literal("")),
});

export async function PATCH(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const user = await requireAuthenticatedUser();
    const parsed = updateProfileSchema.parse(await req.json());

    const updated = await db.user.update({
      where: { id: user.id },
      data: {
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        phone: parsed.phone || null,
        companyName: parsed.companyName || null,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        companyName: true,
      },
    });

    return apiOk({ user: updated });
  } catch (err) {
    return apiError(err);
  }
}
