export const CONSENT_COOKIE_NAME = "bf_cookie_consent";
export const FUNCTIONAL_PREFS_COOKIE_NAME = "bf_functional_prefs";
export const FUNCTIONAL_PREFS_MAX_AGE_SECONDS = 90 * 24 * 60 * 60; // 90 days
export const CONSENT_POLICY_VERSION = "2026-11-27";
export const CONSENT_MAX_AGE_SECONDS = 180 * 24 * 60 * 60; // 180 days

export interface FunctionalPrefs {
  preferredSort?: "featured" | "price_asc" | "price_desc" | "newest" | "name_asc";
  preferredInStockOnly?: boolean;
  updatedAt: string;
}

export type CookieCategoryKey =
  | "necessary"
  | "functional"
  | "analytics"
  | "marketing";

export type ConsentStatus =
  | "accepted_all"
  | "rejected_optional"
  | "custom"
  | "withdrawn";

export interface CookieCategoriesState {
  necessary: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
}

export interface OptionalCategoryInput {
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
}

export interface CookieConsentRecord {
  version: string;
  status: ConsentStatus;
  categories: CookieCategoriesState;
  updatedAt: string;
  expiresAt: string;
}

export interface CookieDisclosureItem {
  name: string;
  provider: string;
  category: CookieCategoryKey;
  purpose: string;
  retention: string;
  storageType: "HTTP Cookie" | "Client Storage";
  condition: string;
}

export const COOKIE_CATEGORY_META: Array<{
  key: CookieCategoryKey;
  title: string;
  required: boolean;
  summary: string;
}> = [
  {
    key: "necessary",
    title: "Strictly Necessary",
    required: true,
    summary:
      "Always enabled. Required for core security, authentication sessions, guest basket and wishlist persistence, and saving your cookie choices.",
  },
  {
    key: "functional",
    title: "Functional",
    required: false,
    summary:
      "Enables optional storefront convenience settings such as remembered workspace display or delivery estimation preferences.",
  },
  {
    key: "analytics",
    title: "Analytics",
    required: false,
    summary:
      "Measures anonymised page visits and performance metrics when an analytics integration is configured and you opt in.",
  },
  {
    key: "marketing",
    title: "Marketing",
    required: false,
    summary:
      "Controls optional advertising measurement and remarketing pixels when configured and explicitly consented to.",
  },
];

export const COOKIE_INVENTORY: CookieDisclosureItem[] = [
  {
    name: "bf_session",
    provider: "British Furniture (First-Party)",
    category: "necessary",
    purpose: "Maintains signed-in customer and staff authentication sessions and CSRF origin protection.",
    retention: "Up to 14 days (configurable via SESSION_TTL_DAYS)",
    storageType: "HTTP Cookie",
    condition: "Set on sign-in (HttpOnly, SameSite=Lax, Secure on HTTPS)",
  },
  {
    name: "bf_guest_cart",
    provider: "British Furniture (First-Party)",
    category: "necessary",
    purpose: "Preserves items in your shopping basket before sign-in or checkout.",
    retention: "30 days",
    storageType: "HTTP Cookie",
    condition: "Set when adding items or saving basket updates as a guest (HttpOnly, SameSite=Lax)",
  },
  {
    name: "bf_guest_wishlist",
    provider: "British Furniture (First-Party)",
    category: "necessary",
    purpose: "Preserves saved wishlist items for guest visitors across page loads.",
    retention: "30 days",
    storageType: "HTTP Cookie",
    condition: "Set when saving wishlist items as a guest (HttpOnly, SameSite=Lax)",
  },
  {
    name: CONSENT_COOKIE_NAME,
    provider: "British Furniture (First-Party)",
    category: "necessary",
    purpose: "Records your selected cookie consent categories, policy version, and timestamp.",
    retention: "180 days",
    storageType: "HTTP Cookie",
    condition: "Set after explicit consent selection (SameSite=Lax, Secure on HTTPS)",
  },
  {
    name: FUNCTIONAL_PREFS_COOKIE_NAME,
    provider: "British Furniture (First-Party)",
    category: "functional",
    purpose: "Stores optional non-essential UI convenience preferences when Functional cookies are enabled.",
    retention: "90 days (deleted immediately if withdrawn)",
    storageType: "HTTP Cookie",
    condition: "Only stored after Functional consent is granted",
  },
  {
    name: "_ga / _ga_* / _gid",
    provider: "Google Analytics 4 (Third-Party, if configured)",
    category: "analytics",
    purpose: "Collects aggregated traffic and page performance metrics.",
    retention: "Per Google Analytics configuration (cleared on withdrawal)",
    storageType: "HTTP Cookie",
    condition: "Only loaded when NEXT_PUBLIC_GA4_MEASUREMENT_ID is set and Analytics consent is granted",
  },
  {
    name: "_fbp / _fbc",
    provider: "Meta Pixel (Third-Party, if configured)",
    category: "marketing",
    purpose: "Measures advertising conversions and campaign attribution.",
    retention: "Per Meta Pixel policy (cleared on withdrawal)",
    storageType: "HTTP Cookie",
    condition: "Only loaded when NEXT_PUBLIC_META_PIXEL_ID is set and Marketing consent is granted",
  },
];

export const OPTIONAL_COOKIE_PREFIXES = [
  FUNCTIONAL_PREFS_COOKIE_NAME,
  "_ga",
  "_gid",
  "_gat",
  "_fbp",
  "_fbc",
];

export function createDefaultOptionalCategories(): OptionalCategoryInput {
  return {
    functional: false,
    analytics: false,
    marketing: false,
  };
}

export function createConsentRecord(
  input: OptionalCategoryInput,
  status: ConsentStatus,
  now = new Date()
): CookieConsentRecord {
  const safeCategories: CookieCategoriesState = {
    necessary: true,
    functional: Boolean(input.functional),
    analytics: Boolean(input.analytics),
    marketing: Boolean(input.marketing),
  };

  if (status === "accepted_all") {
    safeCategories.functional = true;
    safeCategories.analytics = true;
    safeCategories.marketing = true;
  } else if (status === "rejected_optional" || status === "withdrawn") {
    safeCategories.functional = false;
    safeCategories.analytics = false;
    safeCategories.marketing = false;
  }

  const expiresAt = new Date(now.getTime() + CONSENT_MAX_AGE_SECONDS * 1000);
  return {
    version: CONSENT_POLICY_VERSION,
    status,
    categories: safeCategories,
    updatedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

export function isConsentRecordValid(
  record: CookieConsentRecord | null | undefined,
  now = new Date()
): record is CookieConsentRecord {
  if (!record || typeof record !== "object") return false;
  if (record.version !== CONSENT_POLICY_VERSION) return false;
  if (record.categories?.necessary !== true) return false;

  const expiresMs = Date.parse(record.expiresAt);
  if (!Number.isFinite(expiresMs) || expiresMs <= now.getTime()) {
    return false;
  }

  return (
    record.status === "accepted_all" ||
    record.status === "rejected_optional" ||
    record.status === "custom" ||
    record.status === "withdrawn"
  );
}

export function parseConsentCookie(
  rawValue: string | null | undefined,
  now = new Date()
): CookieConsentRecord | null {
  if (!rawValue || rawValue.length > 1024) return null;

  let decoded = rawValue;
  try {
    decoded = decodeURIComponent(rawValue);
  } catch {
    return null;
  }

  try {
    const parsed = JSON.parse(decoded) as Partial<CookieConsentRecord>;
    if (
      !parsed ||
      typeof parsed.version !== "string" ||
      typeof parsed.status !== "string" ||
      typeof parsed.updatedAt !== "string" ||
      typeof parsed.expiresAt !== "string" ||
      !parsed.categories ||
      typeof parsed.categories !== "object"
    ) {
      return null;
    }

    const candidate: CookieConsentRecord = {
      version: parsed.version,
      status: parsed.status as ConsentStatus,
      categories: {
        necessary: true,
        functional: Boolean(parsed.categories.functional),
        analytics: Boolean(parsed.categories.analytics),
        marketing: Boolean(parsed.categories.marketing),
      },
      updatedAt: parsed.updatedAt,
      expiresAt: parsed.expiresAt,
    };

    if (parsed.categories.necessary !== true) return null;
    return isConsentRecordValid(candidate, now) ? candidate : null;
  } catch {
    return null;
  }
}

export function serializeConsentCookie(record: CookieConsentRecord): string {
  return encodeURIComponent(JSON.stringify(record));
}

export function hasCategoryConsent(
  record: CookieConsentRecord | null | undefined,
  category: CookieCategoryKey,
  now = new Date()
): boolean {
  if (category === "necessary") return true;
  if (!isConsentRecordValid(record, now)) return false;
  return Boolean(record.categories[category]);
}

export function readClientConsentCookie(now = new Date()): CookieConsentRecord | null {
  if (typeof document === "undefined") return null;
  try {
    const cookiesList = document.cookie ? document.cookie.split("; ") : [];
    const prefix = `${CONSENT_COOKIE_NAME}=`;
    const match = cookiesList.find((entry) => entry.startsWith(prefix));
    if (!match) return null;
    return parseConsentCookie(match.slice(prefix.length), now);
  } catch {
    return null;
  }
}

export function writeClientConsentCookie(record: CookieConsentRecord): boolean {
  if (typeof document === "undefined") return false;
  try {
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${CONSENT_COOKIE_NAME}=${serializeConsentCookie(
      record
    )}; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
    return true;
  } catch {
    return false;
  }
}

export function expireClientCookie(cookieName: string): void {
  if (typeof document === "undefined") return;
  try {
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    const host =
      typeof window !== "undefined" ? window.location.hostname : "";
    document.cookie = `${cookieName}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureFlag}`;
    if (host && host.includes(".") && host !== "127.0.0.1") {
      document.cookie = `${cookieName}=; Path=/; Domain=${host}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureFlag}`;
      document.cookie = `${cookieName}=; Path=/; Domain=.${host}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureFlag}`;
    }
  } catch {
    // ignore browser storage restrictions
  }
}

export function clearDisallowedOptionalCookies(
  record: CookieConsentRecord | null
): void {
  if (typeof document === "undefined") return;
  try {
    const cookiesList = document.cookie ? document.cookie.split("; ") : [];
    const names = cookiesList
      .map((entry) => entry.split("=")[0]?.trim())
      .filter((name): name is string => Boolean(name));

    const allowFunctional = hasCategoryConsent(record, "functional");
    const allowAnalytics = hasCategoryConsent(record, "analytics");
    const allowMarketing = hasCategoryConsent(record, "marketing");

    for (const name of names) {
      if (!allowFunctional && name === FUNCTIONAL_PREFS_COOKIE_NAME) {
        expireClientCookie(name);
      }
      if (
        !allowAnalytics &&
        (name === "_ga" ||
          name.startsWith("_ga_") ||
          name === "_gid" ||
          name.startsWith("_gat"))
      ) {
        expireClientCookie(name);
      }
      if (!allowMarketing && (name === "_fbp" || name === "_fbc")) {
        expireClientCookie(name);
      }
    }
  } catch {
    // ignore storage restriction
  }
}

export function readFunctionalPrefsCookie(): FunctionalPrefs | null {
  if (typeof document === "undefined") return null;
  try {
    const cookiesList = document.cookie ? document.cookie.split("; ") : [];
    const prefix = `${FUNCTIONAL_PREFS_COOKIE_NAME}=`;
    const match = cookiesList.find((entry) => entry.startsWith(prefix));
    if (!match) return null;
    const raw = match.slice(prefix.length);
    if (!raw || raw.length > 1024) return null;
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<FunctionalPrefs>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      preferredSort: parsed.preferredSort,
      preferredInStockOnly:
        typeof parsed.preferredInStockOnly === "boolean"
          ? parsed.preferredInStockOnly
          : undefined,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeFunctionalPrefsCookie(
  record: CookieConsentRecord | null,
  prefs: Omit<FunctionalPrefs, "updatedAt">
): FunctionalPrefs | null {
  if (typeof document === "undefined") return null;
  if (!hasCategoryConsent(record, "functional")) {
    expireClientCookie(FUNCTIONAL_PREFS_COOKIE_NAME);
    return null;
  }
  const nextPrefs: FunctionalPrefs = {
    ...prefs,
    updatedAt: new Date().toISOString(),
  };
  try {
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${FUNCTIONAL_PREFS_COOKIE_NAME}=${encodeURIComponent(
      JSON.stringify(nextPrefs)
    )}; Path=/; Max-Age=${FUNCTIONAL_PREFS_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
    return nextPrefs;
  } catch {
    return null;
  }
}
