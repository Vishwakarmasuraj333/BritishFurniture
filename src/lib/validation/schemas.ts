import { z } from "zod";

export const ukPostcodeRegex = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;

export const registerSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(200),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/[0-9]/, "Password must include a number"),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  companyName: z.string().trim().max(120).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(200),
  password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(200),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/[0-9]/, "Password must include a number"),
});

export const addressSchema = z.object({
  label: z.string().trim().max(60).optional(),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(120),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  line1: z.string().trim().min(3, "Address line 1 is required").max(180),
  line2: z.string().trim().max(180).optional().or(z.literal("")),
  city: z.string().trim().min(2, "Town or city is required").max(100),
  county: z.string().trim().max(100).optional().or(z.literal("")),
  postcode: z
    .string()
    .trim()
    .regex(ukPostcodeRegex, "Please enter a valid UK postcode (e.g. SO15 3EU)"),
  country: z.string().trim().default("United Kingdom"),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  isDefaultShipping: z.boolean().optional(),
  isDefaultBilling: z.boolean().optional(),
});

export const cartAddItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).nullable().optional(),
  quantity: z.number().int().min(1).max(100).default(1),
});

export const cartUpdateItemSchema = z.object({
  quantity: z.number().int().min(0).max(100),
});

export const applyCouponSchema = z.object({
  code: z.string().trim().min(2).max(50),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email address is required").max(200),
  phone: z.string().trim().min(6, "Contact phone is required").max(30),
  deliveryMethod: z.enum(["standard", "express", "white_glove"]),
  shippingAddress: addressSchema.omit({ isDefaultBilling: true, isDefaultShipping: true }),
  billingSameAsShipping: z.boolean().default(true),
  billingAddress: addressSchema
    .omit({ isDefaultBilling: true, isDefaultShipping: true })
    .optional(),
  customerNotes: z.string().trim().max(600).optional(),
  idempotencyKey: z.string().min(8).max(128),
  simulateOutcome: z.enum(["success", "failure", "pending"]).optional(),
});

export const enquirySchema = z.object({
  type: z
    .enum(["CONTACT", "BESPOKE", "INSTALLATION", "SPECIAL_ORDER", "SUPPORT"])
    .default("CONTACT"),
  name: z.string().trim().min(2, "Your name is required").max(120),
  email: z.string().trim().email("Please enter a valid email").max(200),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  subject: z.string().trim().min(3, "Subject is required").max(180),
  message: z.string().trim().min(10, "Please share a few more details").max(4000),
  metadata: z.record(z.unknown()).optional(),
});

export const newsletterSubscribeSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").max(200),
  source: z.enum(["popup", "footer", "checkout"]).default("footer"),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Please confirm consent to receive email updates" }),
  }),
});

export const reviewCreateSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(10).max(2000),
  authorName: z.string().trim().min(2).max(80).optional(),
});

export const adminProductSchema = z.object({
  name: z.string().trim().min(2).max(200),
  slug: z.string().trim().min(2).max(200).optional(),
  sku: z.string().trim().min(2).max(80),
  categoryId: z.string().min(1),
  shortDescription: z.string().trim().max(500).optional().or(z.literal("")),
  description: z.string().trim().max(10000).optional().or(z.literal("")),
  materialsAndCare: z.string().trim().max(3000).optional().or(z.literal("")),
  dimensions: z.string().trim().max(500).optional().or(z.literal("")),
  leadTimeDays: z.number().int().min(0).max(180).default(5),
  pricePence: z.number().int().min(100).max(100_000_000),
  compareAtPricePence: z.number().int().min(100).nullable().optional(),
  taxRateBps: z.number().int().min(0).max(5000).default(2000),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED", "DISCONTINUED"]).default("DRAFT"),
  isFeatured: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isBundle: z.boolean().default(false),
  seoTitle: z.string().trim().max(160).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(320).optional().or(z.literal("")),
  initialStock: z.number().int().min(0).max(100000).optional(),
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
  images: z
    .array(
      z.object({
        url: z.string().min(1),
        altText: z.string().min(1).max(200),
        isPrimary: z.boolean().optional(),
        sortOrder: z.number().int().optional(),
      })
    )
    .optional(),
  attributes: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        value: z.string().trim().min(1).max(200),
      })
    )
    .optional(),
});

export const adminCategorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
  parentId: z.string().nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isVisibleInNav: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isArchived: z.boolean().default(false),
  seoTitle: z.string().trim().max(160).optional().or(z.literal("")),
  seoDescription: z.string().trim().max(320).optional().or(z.literal("")),
});

export const inventoryAdjustmentSchema = z.object({
  inventoryId: z.string().min(1),
  delta: z.number().int().min(-10000).max(10000).refine((v) => v !== 0, "Delta cannot be 0"),
  reason: z.enum([
    "RESTOCK",
    "MANUAL_ADJUSTMENT",
    "DAMAGED_WRITE_OFF",
    "RETURN_RESTOCK",
  ]),
  note: z.string().trim().max(300).optional(),
  lowStockThreshold: z.number().int().min(0).max(1000).optional(),
});

export const adminCouponSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((s) => s.toUpperCase()),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
  value: z.number().int().min(1),
  minOrderPence: z.number().int().min(0).default(0),
  maxDiscountPence: z.number().int().min(1).nullable().optional(),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
  perCustomerLimit: z.number().int().min(1).nullable().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().default(true),
  isNewsletterPromo: z.boolean().default(false),
});
