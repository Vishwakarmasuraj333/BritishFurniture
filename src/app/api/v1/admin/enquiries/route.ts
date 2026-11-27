import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiError, apiOk } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { recordAuditLog } from "@/server/services/audit.service";

export async function GET(req: NextRequest) {
  try {
    const exportType = req.nextUrl.searchParams.get("export");
    if (exportType === "subscribers_csv") {
      await requireStaffPermission(PERMISSIONS.NEWSLETTER_READ);
      const subscribers = await db.newsletterSubscriber.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          email: true,
          status: true,
          source: true,
          consentGivenAt: true,
          unsubscribedAt: true,
        },
      });
      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      const header = "email,status,source,consentGivenAt,unsubscribedAt";
      const rows = subscribers.map((s) =>
        [
          escapeCsv(s.email),
          escapeCsv(s.status),
          escapeCsv(s.source),
          escapeCsv(s.consentGivenAt.toISOString()),
          escapeCsv(s.unsubscribedAt ? s.unsubscribedAt.toISOString() : ""),
        ].join(",")
      );
      return new NextResponse([header, ...rows].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="newsletter-subscribers.csv"',
        },
      });
    }

    await requireStaffPermission(PERMISSIONS.ENQUIRIES_READ);
    const [enquiries, subscribers, staffUsers] = await Promise.all([
      db.enquiry.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          assignedTo: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      db.newsletterSubscriber.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          status: true,
          source: true,
          consentGivenAt: true,
          unsubscribedAt: true,
        },
      }),
      db.user.findMany({
        where: { role: { code: { not: "CUSTOMER" } }, status: "ACTIVE" },
        orderBy: { firstName: "asc" },
        select: { id: true, firstName: true, lastName: true },
      }),
    ]);

    return apiOk({ enquiries, subscribers, staffUsers });
  } catch (err) {
    return apiError(err);
  }
}

const updateEnquirySchema = z.object({
  id: z.string().min(1),
  status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  internalNotes: z.string().trim().max(2000).optional(),
  assignedToId: z.string().nullable().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const actor = await requireStaffPermission(PERMISSIONS.ENQUIRIES_WRITE);
    const parsed = updateEnquirySchema.parse(await req.json());

    const updated = await db.enquiry.update({
      where: { id: parsed.id },
      data: {
        status: parsed.status,
        ...(parsed.internalNotes !== undefined
          ? { internalNotes: parsed.internalNotes }
          : {}),
        ...(parsed.assignedToId !== undefined
          ? { assignedToId: parsed.assignedToId }
          : {}),
      },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "ENQUIRY_UPDATED",
      entityType: "Enquiry",
      entityId: updated.id,
      afterData: { status: updated.status, assignedToId: updated.assignedToId },
    });

    return apiOk({ enquiry: updated });
  } catch (err) {
    return apiError(err);
  }
}