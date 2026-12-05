import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  CONSENT_COOKIE_NAME,
  CONSENT_POLICY_VERSION,
  FUNCTIONAL_PREFS_COOKIE_NAME,
  clearDisallowedOptionalCookies,
  createConsentRecord,
  createDefaultOptionalCategories,
  hasCategoryConsent,
  isConsentRecordValid,
  parseConsentCookie,
  readFunctionalPrefsCookie,
  serializeConsentCookie,
  writeFunctionalPrefsCookie,
} from "@/lib/cookie-consent";
import { CookieConsentProvider } from "@/components/providers/CookieConsentProvider";
import { CookieSettingsButton } from "@/components/privacy/CookieSettingsButton";

describe("cookie-consent core library", () => {
  it("disables all optional categories by default while keeping necessary enabled", () => {
    const defaults = createDefaultOptionalCategories();
    expect(defaults).toEqual({
      functional: false,
      analytics: false,
      marketing: false,
    });
    expect(hasCategoryConsent(null, "necessary")).toBe(true);
    expect(hasCategoryConsent(null, "functional")).toBe(false);
    expect(hasCategoryConsent(null, "analytics")).toBe(false);
    expect(hasCategoryConsent(null, "marketing")).toBe(false);
  });

  it("serializes and parses valid consent records", () => {
    const now = new Date("2026-11-27T12:00:00.000Z");
    const rec = createConsentRecord(
      { functional: true, analytics: false, marketing: true },
      "custom",
      now
    );
    const serialized = serializeConsentCookie(rec);
    const parsed = parseConsentCookie(serialized, new Date("2026-11-28T12:00:00.000Z"));
    expect(parsed).not.toBeNull();
    expect(parsed?.categories).toEqual({
      necessary: true,
      functional: true,
      analytics: false,
      marketing: true,
    });
  });

  it("rejects expired consent and outdated policy versions for re-consent", () => {
    const now = new Date("2026-11-27T12:00:00.000Z");
    const valid = createConsentRecord(
      { functional: true, analytics: true, marketing: true },
      "accepted_all",
      now
    );
    expect(isConsentRecordValid({ ...valid, version: "1999-01-01" }, now)).toBe(false);
    expect(
      isConsentRecordValid(
        valid,
        new Date(Date.parse(valid.expiresAt) + 1000)
      )
    ).toBe(false);
    expect(parseConsentCookie("not-valid-json")).toBeNull();
  });

  it("only persists bf_functional_prefs when functional consent is granted and clears it when disallowed", () => {
    document.cookie = `${FUNCTIONAL_PREFS_COOKIE_NAME}=; Path=/; Max-Age=0`;
    const now = new Date("2026-11-27T12:00:00.000Z");

    const denied = createConsentRecord(
      { functional: false, analytics: true, marketing: false },
      "custom",
      now
    );
    expect(
      writeFunctionalPrefsCookie(denied, { preferredSort: "price_asc" })
    ).toBeNull();
    expect(readFunctionalPrefsCookie()).toBeNull();

    const granted = createConsentRecord(
      { functional: true, analytics: false, marketing: false },
      "custom",
      new Date()
    );
    const saved = writeFunctionalPrefsCookie(granted, {
      preferredSort: "price_asc",
      preferredInStockOnly: true,
    });
    expect(saved?.preferredSort).toBe("price_asc");
    expect(readFunctionalPrefsCookie()?.preferredInStockOnly).toBe(true);

    clearDisallowedOptionalCookies(denied);
    expect(readFunctionalPrefsCookie()).toBeNull();
  });
});

describe("CookieConsentProvider & UI", () => {
  beforeEach(() => {
    document.cookie = `${CONSENT_COOKIE_NAME}=; Path=/; Max-Age=0`;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            consent: createConsentRecord(
              { functional: false, analytics: false, marketing: false },
              "rejected_optional"
            ),
          },
        }),
      })
    );
  });

  it("renders banner on first visit with Privacy Policy link and accepts/rejects without pre-checked optionals", async () => {
    render(
      <CookieConsentProvider initialConsent={null}>
        <div>Storefront Body</div>
        <CookieSettingsButton />
      </CookieConsentProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByText("We use cookies to make your experience better.")
      ).toBeInTheDocument();
    });

    const policyLink = screen.getByRole("link", { name: "Privacy Policy" });
    expect(policyLink).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/privacy-policy\/?$/)
    );

    fireEvent.click(screen.getByRole("button", { name: "Customize Preferences" }));

    const switches = await screen.findAllByRole("switch");
    expect(switches).toHaveLength(3);
    for (const sw of switches) {
      expect(sw).toHaveAttribute("aria-checked", "false");
    }

    // Enable only Analytics and save custom preferences
    fireEvent.click(screen.getByRole("switch", { name: "Toggle Analytics cookies" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Preferences" }));

    await waitFor(() => {
      expect(screen.queryByTestId("cookie-preferences-modal")).not.toBeInTheDocument();
    });

    expect(document.cookie).toContain(`${CONSENT_COOKIE_NAME}=`);
    const cookiePart = document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${CONSENT_COOKIE_NAME}=`))!
      .split("=")[1];
    const parsed = parseConsentCookie(cookiePart);
    expect(parsed?.version).toBe(CONSENT_POLICY_VERSION);
    expect(parsed?.status).toBe("custom");
    expect(parsed?.categories).toEqual({
      necessary: true,
      functional: false,
      analytics: true,
      marketing: false,
    });
  });
});
