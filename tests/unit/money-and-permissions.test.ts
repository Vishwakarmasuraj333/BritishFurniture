import { describe, expect, it } from "vitest";
import {
  computeDiscountPence,
  computeIncludedVatPence,
  computeSavingsPercent,
  formatGbp,
} from "@/lib/money";
import { PERMISSIONS, isStaffRole, roleHasPermission } from "@/lib/permissions";
import { ALLOWED_ORDER_TRANSITIONS } from "@/server/services/order.service";

describe("Money & Pricing Calculations (GBP minor units)", () => {
  it("formats pence into GBP string accurately", () => {
    expect(formatGbp(34900)).toBe("£349.00");
    expect(formatGbp(99000)).toBe("£990.00");
    expect(formatGbp(0)).toBe("£0.00");
  });

  it("extracts included 20% UK VAT from gross pence", () => {
    expect(computeIncludedVatPence(12000, 2000)).toBe(2000);
    expect(computeIncludedVatPence(0, 2000)).toBe(0);
  });

  it("computes percentage and fixed discounts bounded by cap and subtotal", () => {
    expect(
      computeDiscountPence({
        eligibleSubtotalPence: 50000,
        discountType: "PERCENTAGE",
        value: 10,
        maxDiscountPence: 3000,
      })
    ).toBe(3000);

    expect(
      computeDiscountPence({
        eligibleSubtotalPence: 2000,
        discountType: "FIXED_AMOUNT",
        value: 5000,
      })
    ).toBe(2000);
  });

  it("computes savings percentage only when compareAt exceeds price", () => {
    expect(computeSavingsPercent(34900, 41900)).toBe(17);
    expect(computeSavingsPercent(34900, 34900)).toBeNull();
    expect(computeSavingsPercent(34900, null)).toBeNull();
  });
});

describe("RBAC Role & Permission Boundaries", () => {
  it("rejects customer from staff access", () => {
    expect(isStaffRole("CUSTOMER")).toBe(false);
    expect(roleHasPermission("CUSTOMER", PERMISSIONS.PRODUCTS_READ)).toBe(false);
  });

  it("enforces support vs order manager refund restrictions", () => {
    expect(roleHasPermission("CUSTOMER_SUPPORT", PERMISSIONS.ORDERS_READ)).toBe(true);
    expect(roleHasPermission("CUSTOMER_SUPPORT", PERMISSIONS.ORDERS_REFUND)).toBe(false);
    expect(roleHasPermission("ORDER_MANAGER", PERMISSIONS.ORDERS_REFUND)).toBe(true);
  });

  it("restricts staff write permissions to SUPER_ADMIN", () => {
    expect(roleHasPermission("ADMIN", PERMISSIONS.STAFF_WRITE)).toBe(false);
    expect(roleHasPermission("SUPER_ADMIN", PERMISSIONS.STAFF_WRITE)).toBe(true);
  });
});

describe("Order State Transition Guardrails", () => {
  it("prevents invalid transitions from cancelled or refunded orders", () => {
    expect(ALLOWED_ORDER_TRANSITIONS.CANCELLED).toEqual([]);
    expect(ALLOWED_ORDER_TRANSITIONS.REFUNDED).toEqual([]);
    expect(ALLOWED_ORDER_TRANSITIONS.CONFIRMED).toContain("PROCESSING");
    expect(ALLOWED_ORDER_TRANSITIONS.PENDING_PAYMENT).not.toContain("DELIVERED");
  });
});
