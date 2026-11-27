import assert from "node:assert/strict";
import crypto from "node:crypto";

const BASE = "http://localhost:3000";

function extractCookies(res) {
  const setCookies = res.headers.getSetCookie?.() ?? [];
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      ...(opts.body && !(opts.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(opts.cookie ? { Cookie: opts.cookie } : {}),
      ...(opts.headers ?? {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // HTML or XML
  }
  return { status: res.status, text, json, cookies: extractCookies(res) };
}

async function main() {
  console.log("1. Checking /api/v1/health...");
  const health = await req("/api/v1/health");
  assert.equal(health.status, 200);
  assert.equal(health.json.database, "connected");

  console.log("2. Checking SSR Storefront, SEO, Sitemap, Robots...");
  for (const p of [
    "/",
    "/products",
    "/categories/seating",
    "/products/nola-medium-black-soft-bonded-leather-executive-chair",
    "/sitemap.xml",
    "/robots.txt",
    "/api/v1/docs",
  ]) {
    const r = await req(p);
    assert.equal(r.status, 200, `Expected 200 for ${p}, got ${r.status}`);
  }

  console.log("3. Checking unauthenticated admin rejection (401)...");
  const unauthAdmin = await req("/api/v1/admin/dashboard");
  assert.equal(unauthAdmin.status, 401);

  console.log("4. Checking Customer Support cannot issue refunds (403)...");
  const supportLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "support@britishfurnitures.local",
      password: "SupportDev!2026",
    }),
  });
  assert.equal(supportLogin.status, 200);
  const supportRefund = await req("/api/v1/admin/orders", {
    method: "PATCH",
    cookie: supportLogin.cookies,
    body: JSON.stringify({
      action: "refund",
      orderId: "nonexistent",
      amountPence: 100,
      reason: "Test",
    }),
  });
  assert.equal(supportRefund.status, 403);

  console.log("5. Super Admin login, product creation, storefront visibility, upload validation...");
  const adminLogin = await req("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "superadmin@britishfurnitures.local",
      password: "AdminDev!2026",
    }),
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = adminLogin.cookies;

  // Reject invalid upload (non-image text file)
  const fd = new FormData();
  fd.append("file", new Blob(["not an image"], { type: "text/plain" }), "fake.jpg");
  const badUpload = await req("/api/v1/admin/upload", {
    method: "POST",
    cookie: adminCookie,
    body: fd,
  });
  assert.equal(badUpload.status, 400);

  // Create product
  const cats = await req("/api/v1/admin/categories", { cookie: adminCookie });
  const seatingCat = cats.json.data.categories.find((c) => c.slug === "seating");
  const ts = Date.now();
  const testSku = `BF-E2E-${ts}`;
  const createdProd = await req("/api/v1/admin/products", {
    method: "POST",
    cookie: adminCookie,
    body: JSON.stringify({
      name: `Windsor E2E Chair ${ts}`,
      sku: testSku,
      categoryId: seatingCat.id,
      pricePence: 45000,
      initialStock: 2,
      status: "PUBLISHED",
      shortDescription: "Verified via integration test",
    }),
  });
  assert.equal(createdProd.status, 201);
  const prodId = createdProd.json.data.product.id;

  // Verify visible on storefront search API
  const searchRes = await req(`/api/v1/search?q=${encodeURIComponent(testSku)}`);
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.json.data.products.length, 1);

  console.log("6. Guest cart -> insufficient stock guard -> coupon -> checkout failure -> retry -> webhook idempotency...");
  // Exceed stock (3 > 2)
  const overStock = await req("/api/v1/cart/items", {
    method: "POST",
    body: JSON.stringify({ productId: prodId, quantity: 3 }),
  });
  assert.equal(overStock.status, 409);

  // Valid add (1 unit @ £450)
  const addOk = await req("/api/v1/cart/items", {
    method: "POST",
    body: JSON.stringify({ productId: prodId, quantity: 1 }),
  });
  assert.equal(addOk.status, 201);
  const guestCookie = addOk.cookies;

  // Apply WELCOME10 (10% off £450 = £45 -> £405, free delivery over £250)
  const couponRes = await req("/api/v1/cart", {
    method: "POST",
    cookie: guestCookie,
    body: JSON.stringify({ code: "WELCOME10" }),
  });
  assert.equal(couponRes.status, 200);
  assert.equal(couponRes.json.data.cart.discountPence, 4500);
  assert.equal(couponRes.json.data.cart.totalPence, 40500);

  // Checkout with simulated failure first
  const idempKey = `idem-${Date.now()}`;
  const failedCheckout = await req("/api/v1/checkout", {
    method: "POST",
    cookie: guestCookie,
    body: JSON.stringify({
      customerName: "Integration Tester",
      email: "tester@britishfurnitures.local",
      phone: "03303209609",
      deliveryMethod: "standard",
      shippingAddress: {
        recipientName: "Integration Tester",
        line1: "12 Shirley Road",
        city: "Southampton",
        postcode: "SO15 3EU",
      },
      billingSameAsShipping: true,
      idempotencyKey: idempKey,
      simulateOutcome: "failure",
    }),
  });
  assert.equal(failedCheckout.status, 201);
  const orderNum = failedCheckout.json.data.order.orderNumber;
  assert.equal(failedCheckout.json.data.order.paymentStatus, "FAILED");

  // Retry payment without creating duplicate order
  const retryRes = await req(`/api/v1/orders/${orderNum}`, {
    method: "POST",
    body: JSON.stringify({
      action: "retry_payment",
      simulateOutcome: "success",
      email: "tester@britishfurnitures.local",
    }),
  });
  assert.equal(retryRes.status, 200);
  assert.equal(retryRes.json.data.order.paymentStatus, "PAID");
  assert.equal(retryRes.json.data.order.status, "CONFIRMED");

  // Duplicate webhook replay must be idempotent (with HMAC signature verification)
  const payIntent = retryRes.json.data.order.payments.find((p) => p.status === "PAID").providerIntentId;
  const webhookPayload = JSON.stringify({
    eventId: `dev_evt_${payIntent}_succeeded`,
    paymentIntentId: payIntent,
    eventType: "payment_intent.succeeded",
  });
  const secret = process.env.AUTH_SECRET ?? "b7f2e91c4d8a3065e1f4a8c2d9b7e301a4f6c8d2e5b9a103";
  const devSig = crypto.createHmac("sha256", secret).update(webhookPayload).digest("hex");
  const dupWebhook = await req("/api/v1/payments/webhook", {
    method: "POST",
    headers: { "x-bf-dev-signature": devSig },
    body: webhookPayload,
  });
  assert.equal(dupWebhook.status, 200);
  assert.equal(dupWebhook.json.data.alreadyProcessed, true);

  console.log("7. Enquiry & Newsletter persistence...");
  const enqRes = await req("/api/v1/enquiries", {
    method: "POST",
    body: JSON.stringify({
      type: "BESPOKE",
      name: "Integration Tester",
      email: "tester@britishfurnitures.local",
      subject: "Boardroom table quote",
      message: "Looking for 4m oak boardroom table delivered to Southampton.",
    }),
  });
  assert.equal(enqRes.status, 201);

  const adminEnq = await req("/api/v1/admin/enquiries", { cookie: adminCookie });
  assert.equal(adminEnq.status, 200);
  assert.ok(
    adminEnq.json.data.enquiries.some(
      (e) => e.reference === enqRes.json.data.enquiry.reference
    )
  );

  const newsRes = await req("/api/v1/newsletter", {
    method: "POST",
    body: JSON.stringify({
      email: `news-${Date.now()}@britishfurnitures.local`,
      source: "popup",
      consent: true,
    }),
  });
  assert.equal(newsRes.status, 201);
  assert.equal(newsRes.json.data.promoCode, "WELCOME10");

  // Clean up test product by archiving it so catalogue stays clean
  await req(`/api/v1/admin/products/${prodId}`, {
    method: "DELETE",
    cookie: adminCookie,
  });

  console.log("ALL LIVE INTEGRATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error("INTEGRATION CHECK FAILED:", err);
  process.exit(1);
});
