import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { checkRateLimit, generateOpaqueToken } from "@/lib/security";
import { enquirySchema } from "@/lib/validation/schemas";
import { sendTransactionalEmail } from "@/server/services/email.service";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const rate = checkRateLimit({ key: `enquiry:${ip}`, limit: 10, windowMs: 60_000 * 15 });
    if (!rate.allowed) {
      throw new AppError(429, "RATE_LIMITED", "Too many enquiries sent. Please wait a few minutes.");
    }

    const parsed = enquirySchema.parse(await req.json());
    const reference = `ENQ-${generateOpaqueToken(4).toUpperCase().slice(0, 6)}`;

    const enquiry = await db.enquiry.create({
      data: {
        reference,
        type: parsed.type,
        name: parsed.name,
        email: parsed.email.toLowerCase(),
        phone: parsed.phone || null,
        company: parsed.company || null,
        subject: parsed.subject,
        message: parsed.message,
        metadata: (parsed.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    await sendTransactionalEmail({
      to: enquiry.email,
      subject: `British Furniture — Enquiry Received (${enquiry.reference})`,
      template: "enquiry_acknowledgement",
      bodyText: `Dear ${enquiry.name},\n\nThank you for contacting British Furniture. Your enquiry reference is ${enquiry.reference}.\nOur Southampton trade team will review your request and respond promptly.\n\nSubject: ${enquiry.subject}`,
      metadata: { enquiryId: enquiry.id, reference: enquiry.reference },
    });

    return apiOk({ enquiry }, 201);
  } catch (err) {
    return apiError(err);
  }
}
