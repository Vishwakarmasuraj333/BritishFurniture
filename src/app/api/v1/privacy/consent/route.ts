import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, apiOk } from "@/lib/api-response";
import { verifySameOriginRequest } from "@/lib/auth";
import {
  CONSENT_COOKIE_NAME,
  CONSENT_MAX_AGE_SECONDS,
  FUNCTIONAL_PREFS_COOKIE_NAME,
  FUNCTIONAL_PREFS_MAX_AGE_SECONDS,
  createConsentRecord,
  parseConsentCookie,
} from "@/lib/cookie-consent";
import { getEnv } from "@/lib/env";

const consentPayloadSchema = z.object({
  status: z.enum(["accepted_all", "rejected_optional", "custom", "withdrawn"]),
  categories: z
    .object({
      functional: z.boolean().default(false),
      analytics: z.boolean().default(false),
      marketing: z.boolean().default(false),
    })
    .optional(),
});

function isHttpsProduction() {
  const env = getEnv();
  return (
    env.NODE_ENV === "production" &&
    env.NEXT_PUBLIC_APP_URL.startsWith("https://")
  );
}

export async function GET(req: NextRequest) {
  const raw = req.cookies.get(CONSENT_COOKIE_NAME)?.value;
  const consent = parseConsentCookie(raw);
  return apiOk({ consent });
}

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const body = consentPayloadSchema.parse(await req.json());

    const record = createConsentRecord(
      body.categories ?? {
        functional: false,
        analytics: false,
        marketing: false,
      },
      body.status
    );

    const res = NextResponse.json({ data: { consent: record } }, { status: 200 });
    const secure = isHttpsProduction();

    res.cookies.set(CONSENT_COOKIE_NAME, JSON.stringify(record), {
      httpOnly: false, // Managed interactively on client while enforced server-side
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: CONSENT_MAX_AGE_SECONDS,
    });

    if (record.categories.functional) {
      const existingPrefs = req.cookies.get(FUNCTIONAL_PREFS_COOKIE_NAME)?.value;
      if (!existingPrefs) {
        res.cookies.set(
          FUNCTIONAL_PREFS_COOKIE_NAME,
          JSON.stringify({ updatedAt: record.updatedAt }),
          {
            httpOnly: false,
            sameSite: "lax",
            secure,
            path: "/",
            maxAge: FUNCTIONAL_PREFS_MAX_AGE_SECONDS,
          }
        );
      }
    } else {
      res.cookies.set(FUNCTIONAL_PREFS_COOKIE_NAME, "", {
        httpOnly: false,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: 0,
      });
    }

    if (!record.categories.analytics) {
      for (const name of ["_ga", "_gid", "_gat"]) {
        if (req.cookies.has(name)) {
          res.cookies.delete(name);
        }
      }
      for (const cookie of req.cookies.getAll()) {
        if (cookie.name.startsWith("_ga_")) {
          res.cookies.delete(cookie.name);
        }
      }
    }

    if (!record.categories.marketing) {
      for (const name of ["_fbp", "_fbc"]) {
        if (req.cookies.has(name)) {
          res.cookies.delete(name);
        }
      }
    }

    return res;
  } catch (err) {
    return apiError(err);
  }
}
