import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET() {
  try {
    await requireStaffPermission(PERMISSIONS.STAFF_READ);
    const [staff, roles, auditLogs] = await Promise.all([
      db.user.findMany({
        where: { role: { code: { not: "CUSTOMER" } } },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          status: true,
          lastLoginAt: true,
          role: { select: { id: true, code: true, name: true } },
        },
      }),
      db.role.findMany({
        where: { code: { not: "CUSTOMER" } },
        orderBy: { name: "asc" },
        include: {
          permissions: { include: { permission: true } },
        },
      }),
      db.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          actor: { select: { email: true, firstName: true, lastName: true } },
        },
      }),
    ]);

    return apiOk({ staff, roles, auditLogs });
  } catch (err) {
    return apiError(err);
  }
}

const patchStaffSchema = z.object({
  userId: z.string().min(1),
  roleCode: z
    .enum([
      "SUPER_ADMIN",
      "ADMIN",
      "CATALOGUE_MANAGER",
      "ORDER_MANAGER",
      "CUSTOMER_SUPPORT",
      "CONTENT_MANAGER",
    ])
    .optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.STAFF_WRITE);
    const parsed = patchStaffSchema.parse(await req.json());

    if (parsed.userId === actor.id && parsed.status === "SUSPENDED") {
      throw new AppError(400, "SELF_SUSPEND_BLOCKED", "You cannot suspend your own account.");
    }

    const existing = await db.user.findUnique({
      where: { id: parsed.userId },
      include: { role: true },
    });
    if (!existing) {
      throw new AppError(404, "STAFF_NOT_FOUND", "Staff member not found.");
    }

    let roleId = existing.roleId;
    if (parsed.roleCode) {
      const targetRole = await db.role.findUnique({
        where: { code: parsed.roleCode },
      });
      if (!targetRole) throw new AppError(400, "INVALID_ROLE", "Role not found.");
      roleId = targetRole.id;
    }

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.user.update({
        where: { id: existing.id },
        data: {
          roleId,
          ...(parsed.status ? { status: parsed.status } : {}),
        },
        select: {
          id: true,
          email: true,
          status: true,
          role: { select: { code: true, name: true } },
        },
      });
      if (parsed.status === "SUSPENDED") {
        await tx.session.updateMany({
          where: { userId: existing.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return res;
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "STAFF_UPDATED",
      entityType: "User",
      entityId: existing.id,
      beforeData: { role: existing.role.code, status: existing.status },
      afterData: { role: updated.role.code, status: updated.status },
    });

    return apiOk({ staffMember: updated });
  } catch (err) {
    return apiError(err);
  }
}
