import { describe, expect, it } from "vitest";
import {
  adminCouponSchema,
  adminProductSchema,
  checkoutSchema,
  inventoryAdjustmentSchema,
  newsletterSubscribeSchema,
  registerSchema,
} from "@/lib/validation/schemas";

describe("Zod Request Validation Schemas", () => {
  it("validates UK postcodes and checkout input", () => {
    const valid = checkoutSchema.safeParse({
      customerName: "James Thornton",
      email: "james@example.co.uk",
      phone: "03303209609",
      deliveryMethod: "standard",
      shippingAddress: {
        recipientName: "James Thornton",
        line1: "12 Shirley Road",
        city: "Southampton",
        postcode: "SO15 3EU",
      },
      billingSameAsShipping: true,
      idempotencyKey: "12345678-abcd-efgh",
    });
    expect(valid.success).toBe(true);

    const badPostcode = checkoutSchema.safeParse({
      customerName: "James",
      email: "james@example.co.uk",
      phone: "03303209609",
      deliveryMethod: "standard",
      shippingAddress: {
        recipientName: "James",
        line1: "12 Shirley Road",
        city: "Southampton",
        postcode: "INVALID",
      },
      idempotencyKey: "12345678-abcd-efgh",
    });
    expect(badPostcode.success).toBe(false);
  });

  it("enforces password complexity on registration", () => {
    expect(
      registerSchema.safeParse({
        email: "user@test.co.uk",
        password: "weak",
        firstName: "A",
        lastName: "B",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "user@test.co.uk",
        password: "StrongPass123",
        firstName: "A",
        lastName: "B",
      }).success
    ).toBe(true);
  });

  it("requires explicit consent for newsletter subscriptions", () => {
    expect(
      newsletterSubscribeSchema.safeParse({
        email: "test@test.co.uk",
        source: "popup",
        consent: false,
      }).success
    ).toBe(false);
  });

  it("rejects zero inventory adjustments and normalizes coupon codes", () => {
    expect(
      inventoryAdjustmentSchema.safeParse({
        inventoryId: "inv_1",
        delta: 0,
        reason: "RESTOCK",
      }).success
    ).toBe(false);

    const coupon = adminCouponSchema.parse({
      code: "welcome10",
      discountType: "PERCENTAGE",
      value: 10,
    });
    expect(coupon.code).toBe("WELCOME10");

    expect(
      adminProductSchema.safeParse({
        name: "Test Chair",
        sku: "BF-TEST-1",
        categoryId: "cat_1",
        pricePence: 50, // below min 100
      }).success
    ).toBe(false);
  });
});
