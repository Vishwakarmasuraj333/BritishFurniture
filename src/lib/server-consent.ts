import { cookies } from "next/headers";
import {
  CONSENT_COOKIE_NAME,
  type CookieConsentRecord,
  parseConsentCookie,
} from "./cookie-consent";

export async function getServerCookieConsent(): Promise<CookieConsentRecord | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(CONSENT_COOKIE_NAME)?.value;
    return parseConsentCookie(raw);
  } catch {
    return null;
  }
}
