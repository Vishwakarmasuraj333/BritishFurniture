import crypto from "node:crypto";
import { z } from "zod";

function isPostgresUrl(value: string | undefined): value is string {
  return Boolean(
    value &&
      (value.startsWith("postgres://") || value.startsWith("postgresql://"))
  );
}

/**
 * Normalizes DATABASE_URL and DIRECT_URL across local .env and Vercel Postgres /
 * Prisma Postgres / Neon integrations so Prisma Client never crashes on alias
 * variable names or a missing DIRECT_URL.
 */
export function resolveDatabaseUrls(): {
  databaseUrl: string | undefined;
  directUrl: string | undefined;
} {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.PRISMA_DATABASE_URL,
    process.env.DIRECT_URL,
  ].filter((v): v is string => Boolean(v && v.trim().length > 0));

  const preferredPg = candidates.find(isPostgresUrl);
  const databaseUrl = isPostgresUrl(process.env.DATABASE_URL)
    ? process.env.DATABASE_URL
    : preferredPg ?? candidates[0];

  const directCandidates = [
    process.env.DIRECT_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.POSTGRES_URL,
    databaseUrl,
  ].filter((v): v is string => Boolean(v && v.trim().length > 0));

  const directUrl = directCandidates.find(isPostgresUrl) ?? directCandidates[0];

  if (databaseUrl && !isPostgresUrl(process.env.DATABASE_URL)) {
    process.env.DATABASE_URL = databaseUrl;
  }
  if (directUrl && !process.env.DIRECT_URL) {
    process.env.DIRECT_URL = directUrl;
  }

  return { databaseUrl, directUrl };
}

export function resolveAppUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

let warnedMissingAuthSecret = false;

function resolveAuthSecret(databaseUrl: string | undefined): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16 && !configured.startsWith("dev-only-")) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    if (!warnedMissingAuthSecret) {
      warnedMissingAuthSecret = true;
      console.warn(
        "[env] AUTH_SECRET is not set in production; deriving a deployment-bound fallback secret. Set AUTH_SECRET in Vercel Environment Variables for persistent sessions."
      );
    }
    const entropy = [
      process.env.VERCEL_PROJECT_ID ?? "",
      process.env.VERCEL_GIT_REPO_ID ?? "",
      process.env.VERCEL_URL ?? "",
      databaseUrl ?? "",
      "british-furniture-session-fallback",
    ].join("|");
    return crypto.createHash("sha256").update(entropy).digest("hex");
  }

  return configured || "dev-only-british-furniture-secret-change-in-prod";
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SITE_NAME: z.string().min(1).default("British Furniture"),
  DATABASE_URL: z.string().default(""),
  DIRECT_URL: z.string().optional(),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 characters"),
  SESSION_COOKIE_NAME: z.string().min(1).default("bf_session"),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  PAYMENT_PROVIDER: z.enum(["dev_sandbox", "stripe"]).default("dev_sandbox"),
  STRIPE_PUBLISHABLE_KEY: z.string().optional().default(""),
  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),
  EMAIL_PROVIDER: z.enum(["dev_console", "resend", "smtp"]).default("dev_console"),
  EMAIL_FROM: z
    .string()
    .default("British Furniture <noreply@britishfurnitures.co.uk>"),
  RESEND_API_KEY: z.string().optional().default(""),
  STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
  REDIS_URL: z.string().optional().default(""),
  NEXT_PUBLIC_GA4_MEASUREMENT_ID: z.string().optional().default(""),
  NEXT_PUBLIC_META_PIXEL_ID: z.string().optional().default(""),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;

  const { databaseUrl, directUrl } = resolveDatabaseUrls();

  const parsed = envSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_URL: resolveAppUrl(),
    NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME,
    DATABASE_URL: databaseUrl ?? "",
    DIRECT_URL: directUrl,
    AUTH_SECRET: resolveAuthSecret(databaseUrl),
    SESSION_COOKIE_NAME: process.env.SESSION_COOKIE_NAME,
    SESSION_TTL_DAYS: process.env.SESSION_TTL_DAYS,
    PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER,
    STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
    EMAIL_FROM: process.env.EMAIL_FROM,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    STORAGE_PROVIDER: process.env.STORAGE_PROVIDER,
    REDIS_URL: process.env.REDIS_URL,
    NEXT_PUBLIC_GA4_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
    NEXT_PUBLIC_META_PIXEL_ID: process.env.NEXT_PUBLIC_META_PIXEL_ID,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
