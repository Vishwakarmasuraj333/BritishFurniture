import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  template: string;
  bodyText: string;
  metadata?: Record<string, unknown>;
}) {
  const env = getEnv();
  let status = "QUEUED";

  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [params.to],
          subject: params.subject,
          text: params.bodyText,
        }),
      });
      status = res.ok ? "SENT" : "FAILED";
    } catch {
      status = "FAILED";
    }
  } else {
    status = "SENT_DEV_OUTBOX";
    if (env.NODE_ENV !== "test") {
      console.info(
        `[DEV EMAIL] To=${params.to} | Template=${params.template} | Subject=${params.subject}`
      );
    }
  }

  return db.emailOutbox.create({
    data: {
      toEmail: params.to,
      subject: params.subject,
      template: params.template,
      bodyText: params.bodyText,
      status,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}
