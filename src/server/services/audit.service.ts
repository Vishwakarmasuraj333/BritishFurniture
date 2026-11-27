import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export async function recordAuditLog(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: unknown;
  afterData?: unknown;
}) {
  let ipAddress: string | null = null;
  let userAgent: string | null = null;
  try {
    const hdrs = await headers();
    ipAddress =
      hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      hdrs.get("x-real-ip") ??
      null;
    userAgent = hdrs.get("user-agent")?.slice(0, 300) ?? null;
  } catch {
    // Running outside request context (e.g. seed or unit test)
  }

  return db.auditLog.create({
    data: {
      actorId: params.actorId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      beforeData:
        params.beforeData !== undefined
          ? (params.beforeData as Prisma.InputJsonValue)
          : undefined,
      afterData:
        params.afterData !== undefined
          ? (params.afterData as Prisma.InputJsonValue)
          : undefined,
      ipAddress,
      userAgent,
    },
  });
}
