/**
 * Monetary utilities — all amounts stored and calculated as integer pence (GBP minor units).
 */

export function formatGbp(pence: number): string {
  const safePence = Number.isFinite(pence) ? Math.round(pence) : 0;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safePence / 100);
}

/**
 * Computes UK VAT component from a VAT-inclusive line total, or adds VAT if configured exclusive.
 * Prices in British Furniture are stored inclusive of 20% VAT unless otherwise configured.
 */
export function computeIncludedVatPence(
  grossPence: number,
  taxRateBps: number = 2000
): number {
  if (grossPence <= 0 || taxRateBps <= 0) return 0;
  return Math.round((grossPence * taxRateBps) / (10000 + taxRateBps));
}

export function computeDiscountPence(params: {
  eligibleSubtotalPence: number;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  value: number;
  maxDiscountPence?: number | null;
}): number {
  const { eligibleSubtotalPence, discountType, value, maxDiscountPence } = params;
  if (eligibleSubtotalPence <= 0 || value <= 0) return 0;

  let discount =
    discountType === "PERCENTAGE"
      ? Math.round((eligibleSubtotalPence * Math.min(value, 100)) / 100)
      : value;

  if (maxDiscountPence != null && maxDiscountPence > 0) {
    discount = Math.min(discount, maxDiscountPence);
  }

  return Math.min(discount, eligibleSubtotalPence);
}

export function computeSavingsPercent(
  pricePence: number,
  compareAtPricePence?: number | null
): number | null {
  if (!compareAtPricePence || compareAtPricePence <= pricePence || compareAtPricePence <= 0) {
    return null;
  }
  return Math.round(((compareAtPricePence - pricePence) / compareAtPricePence) * 100);
}
