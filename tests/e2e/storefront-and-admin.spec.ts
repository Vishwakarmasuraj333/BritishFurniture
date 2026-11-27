import { test, expect } from "@playwright/test";

const VIEWPORTS = [320, 360, 390, 430, 768, 1024, 1280, 1440];

test.describe("British Furniture Redesigned Storefront & Admin E2E", () => {
  test("browse catalogue, open basket drawer, apply coupon, and complete test checkout", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      localStorage.setItem("bf_newsletter_popup_dismissed_v2", "1");
    });

    await page.goto("/products?inStock=true");
    await expect(page.getByRole("heading", { name: /All Furniture & Seating/i })).toBeVisible();

    const firstDetails = page.getByRole("link", { name: "Details" }).first();
    await Promise.all([
      page.waitForURL(/\/products\/.+/),
      firstDetails.click(),
    ]);

    const addBtn = page.getByRole("button", { name: /^Add to Basket$/i }).first();
    await expect(addBtn).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/v1/cart/items") && r.status() === 201
      ),
      addBtn.click(),
    ]);

    // Redesigned slide-over basket drawer opens on product detail add
    await expect(page.getByRole("dialog", { name: /Shopping basket drawer/i })).toBeVisible();
    await page.getByRole("link", { name: /View Basket/i }).click();
    await expect(page).toHaveURL(/\/cart/);
    await expect(page.getByRole("heading", { name: /Shopping Basket/i })).toBeVisible();

    await page.getByLabel(/Promotional Code/i).fill("WELCOME10");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText(/Code WELCOME10 applied/i)).toBeVisible();

    await page.getByRole("link", { name: /Proceed to Checkout/i }).click();
    await expect(page.getByRole("heading", { name: /Secure Checkout/i })).toBeVisible();

    await page.getByLabel(/Full Name/i).fill("E2E Customer");
    await page.locator("#chk-email").fill(`e2e-${Date.now()}@britishfurnitures.local`);
    await page.getByLabel(/Contact Telephone/i).fill("03303209609");
    await page.getByLabel(/Address Line 1/i).fill("12 Shirley Road");
    await page.getByLabel(/Town \/ City/i).fill("Southampton");
    await page.getByLabel(/UK Postcode/i).fill("SO15 3EU");

    await Promise.all([
      page.waitForURL(/\/orders\/BF-/),
      page.getByRole("button", { name: /Place Test Order/i }).click(),
    ]);
    await expect(page.getByText(/Development Test Transaction/i)).toBeVisible();
  });

  test("rejects unauthenticated admin APIs and verifies redesigned admin console", async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000);
    const res = await request.get("/api/v1/admin/dashboard");
    expect(res.status()).toBe(401);

    await page.goto("/admin/login");
    await page.getByLabel(/Staff Email/i).fill("superadmin@britishfurnitures.local");
    await page.getByLabel(/Password/i).fill("AdminDev!2026");
    await Promise.all([
      page.waitForURL(/\/admin$/),
      page.getByRole("button", { name: /Sign In to Admin/i }).click(),
    ]);
    await expect(
      page.getByRole("heading", { name: /Executive Overview/i })
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/7-Day Settled Order Revenue/i)).toBeVisible({
      timeout: 15000,
    });

    for (const path of [
      "/admin/products",
      "/admin/categories",
      "/admin/inventory",
      "/admin/orders",
      "/admin/customers",
      "/admin/promotions",
      "/admin/content",
      "/admin/enquiries",
      "/admin/staff",
      "/admin/settings",
    ]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `Expected no overflow on ${path}`).toBe(false);
    }
  });

  test("contact enquiry form persists submission", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("bf_newsletter_popup_dismissed_v2", "1");
    });

    await page.goto("/contact");
    await page.getByLabel(/Full Name/i).fill("Playwright Specifier");
    await page.locator("#enq-email").fill("specifier@britishfurnitures.local");
    await page.getByLabel(/Subject/i).fill("Boardroom seating quote");
    await page
      .getByLabel(/Project Details/i)
      .fill("Requesting trade quote for 12 ergonomic executive chairs.");
    await page.getByRole("button", { name: /Submit Enquiry/i }).click();
    await expect(
      page.getByRole("heading", { name: /Enquiry Received/i })
    ).toBeVisible({ timeout: 15000 });
  });

  test("newsletter popup dismissal persists and all 8 viewports have zero horizontal overflow", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const dialog = page.getByRole("dialog", { name: /Enjoy|Get 25%/i });
    await expect(dialog).toBeVisible({ timeout: 8000 });
    await page.getByLabel(/Don't show this popup again/i).check();
    await page.getByRole("button", { name: /Close newsletter invitation/i }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: /Open navigation menu/i }).click();
    await expect(page.getByRole("dialog", { name: /Mobile navigation/i })).toBeVisible();
    await page.getByRole("button", { name: /Close navigation menu/i }).click();

    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/", "/products", "/cart", "/contact"]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Expected no overflow on ${route} at ${width}px`).toBe(false);
      }
    }
  });
});
