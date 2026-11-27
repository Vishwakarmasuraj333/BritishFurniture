import { test, expect } from "@playwright/test";

test.describe("Cookie Consent & Preference Management", () => {
  test("banner appears on first visit, blocks tracking before consent, saves granular choices, persists across refresh, supports withdrawal and version re-consent", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => {
      localStorage.setItem("bf_newsletter_popup_dismissed_v2", "1");
    });

    // 1. First-time visitor sees the cookie consent banner & zero tracking requests
    const trackingRequests: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("googletagmanager.com") || url.includes("facebook.net")) {
        trackingRequests.push(url);
      }
    });

    await page.goto("/products?inStock=true");
    const banner = page.getByTestId("cookie-consent-banner");
    await expect(banner).toBeVisible({ timeout: 8000 });
    await expect(
      banner.getByRole("heading", {
        name: "We use cookies to make your experience better.",
      })
    ).toBeVisible();
    await expect(
      banner.getByRole("link", { name: "Privacy Policy" })
    ).toHaveAttribute("href", /^\/privacy-policy\/?$/);
    expect(trackingRequests).toHaveLength(0);

    // Scrolling or navigating does NOT count as consent
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(banner).toBeVisible();

    // 2. Customize Preferences starts with all 3 optional switches disabled
    await banner.getByRole("button", { name: "Customize Preferences" }).click();
    const modal = page.getByTestId("cookie-preferences-modal");
    await expect(modal).toBeVisible();

    for (const label of [
      "Toggle Functional cookies",
      "Toggle Analytics cookies",
      "Toggle Marketing cookies",
    ]) {
      await expect(modal.getByRole("switch", { name: label })).toHaveAttribute(
        "aria-checked",
        "false"
      );
    }

    // Keyboard Escape closes modal cleanly without granting consent
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await expect(banner).toBeVisible();

    // 3. Reject Optional Cookies works and persists HTTP cookie without optional tracking
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/v1/privacy/consent") && r.status() === 200
      ),
      banner.getByRole("button", { name: "Reject Optional Cookies" }).click(),
    ]);
    await expect(banner).toBeHidden();

    // Essential functionality (guest basket) still works with rejected optional cookies
    const firstDetails = page.getByRole("link", { name: "Details" }).first();
    await Promise.all([page.waitForURL(/\/products\/.+/), firstDetails.click()]);
    const addBtn = page.getByRole("button", { name: /^Add to Basket$/i }).first();
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/v1/cart/items") && r.status() === 201
      ),
      addBtn.click(),
    ]);
    await page.getByRole("button", { name: /Close basket drawer/i }).click();

    // Banner remains hidden after navigation & full reload
    await page.reload();
    await page.waitForTimeout(400);
    await expect(banner).toBeHidden();

    // 4. Footer Cookie Settings button reopens modal & saves custom preferences
    const footerSettings = page
      .locator("footer")
      .getByRole("button", { name: "Cookie Settings" })
      .first();
    await footerSettings.scrollIntoViewIfNeeded();
    await footerSettings.click();
    await expect(modal).toBeVisible();

    await modal.getByRole("switch", { name: "Toggle Analytics cookies" }).click();
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/v1/privacy/consent") && r.status() === 200
      ),
      modal.getByRole("button", { name: "Save Preferences" }).click(),
    ]);
    await expect(modal).toBeHidden();

    // Verify persistent first-party cookie state
    const cookiesAfterSave = await page.context().cookies();
    const consentCookie = cookiesAfterSave.find((c) => c.name === "bf_cookie_consent");
    expect(consentCookie).toBeDefined();
    const decoded = JSON.parse(decodeURIComponent(consentCookie!.value));
    expect(decoded.status).toBe("custom");
    expect(decoded.categories).toEqual({
      necessary: true,
      functional: false,
      analytics: true,
      marketing: false,
    });

    // 5. Reopen Cookie Settings & test Withdraw Consent + clears stale optional cookies
    await page.context().addCookies([
      {
        name: "_ga",
        value: "GA1.1.test.123",
        domain: "localhost",
        path: "/",
      },
      {
        name: "_fbp",
        value: "fb.1.test.123",
        domain: "localhost",
        path: "/",
      },
    ]);

    await footerSettings.click();
    await expect(modal).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/v1/privacy/consent") && r.status() === 200
      ),
      modal.getByRole("button", { name: "Withdraw Consent" }).click(),
    ]);
    await expect(modal).toBeHidden();

    const cookiesAfterWithdraw = await page.context().cookies();
    expect(cookiesAfterWithdraw.find((c) => c.name === "_ga")).toBeUndefined();
    expect(cookiesAfterWithdraw.find((c) => c.name === "_fbp")).toBeUndefined();
    const withdrawnDecoded = JSON.parse(
      decodeURIComponent(
        cookiesAfterWithdraw.find((c) => c.name === "bf_cookie_consent")!.value
      )
    );
    expect(withdrawnDecoded.status).toBe("withdrawn");
    expect(withdrawnDecoded.categories).toEqual({
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false,
    });

    // 6. Accept All enables all optional categories
    await footerSettings.click();
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/v1/privacy/consent") && r.status() === 200
      ),
      modal.getByRole("button", { name: "Accept All" }).click(),
    ]);
    const acceptedDecoded = JSON.parse(
      decodeURIComponent(
        (await page.context().cookies()).find((c) => c.name === "bf_cookie_consent")!
          .value
      )
    );
    expect(acceptedDecoded.status).toBe("accepted_all");
    expect(acceptedDecoded.categories).toEqual({
      necessary: true,
      functional: true,
      analytics: true,
      marketing: true,
    });

    // 7. Consent-version change triggers re-consent banner automatically
    await page.context().addCookies([
      {
        name: "bf_cookie_consent",
        value: encodeURIComponent(
          JSON.stringify({
            version: "2020-01-01",
            status: "accepted_all",
            categories: {
              necessary: true,
              functional: true,
              analytics: true,
              marketing: true,
            },
            updatedAt: "2020-01-01T00:00:00.000Z",
            expiresAt: "2030-01-01T00:00:00.000Z",
          })
        ),
        domain: "localhost",
        path: "/",
      },
    ]);
    await page.goto("/privacy-policy/");
    await expect(
      page.getByRole("heading", { name: /Privacy & Cookies Policy/i })
    ).toBeVisible();
    await expect(banner).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Manage Cookie Settings/i })
    ).toBeVisible();
  });
});
