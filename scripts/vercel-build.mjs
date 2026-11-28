import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function loadDotEnvIfPresent() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    if (key === "NODE_ENV") continue;
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function isPostgresUrl(value) {
  return Boolean(
    value &&
      (value.startsWith("postgres://") || value.startsWith("postgresql://"))
  );
}

function resolveEnv() {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.PRISMA_DATABASE_URL,
    process.env.DIRECT_URL,
  ].filter((v) => Boolean(v && v.trim().length > 0));

  const preferredPg = candidates.find(isPostgresUrl);
  const databaseUrl = isPostgresUrl(process.env.DATABASE_URL)
    ? process.env.DATABASE_URL
    : preferredPg ?? candidates[0];

  const directCandidates = [
    process.env.DIRECT_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.POSTGRES_URL,
    databaseUrl,
  ].filter((v) => Boolean(v && v.trim().length > 0));

  const directUrl = directCandidates.find(isPostgresUrl) ?? directCandidates[0];

  if (databaseUrl) process.env.DATABASE_URL = databaseUrl;
  if (directUrl) process.env.DIRECT_URL = directUrl;

  return { databaseUrl, directUrl };
}

function run(cmd, extraEnv = {}) {
  console.log(`[vercel-build] Running: ${cmd}`);
  execSync(cmd, { stdio: "inherit", env: { ...process.env, ...extraEnv } });
}

async function seedIfEmpty() {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const [roleCount, productCount] = await Promise.all([
      prisma.role.count(),
      prisma.product.count(),
    ]);
    if (roleCount === 0 || productCount === 0) {
      console.log(
        `[vercel-build] Empty catalog detected (roles=${roleCount}, products=${productCount}); seeding initial storefront data...`
      );
      run("npx tsx prisma/seed.ts");
    } else {
      console.log(
        `[vercel-build] Database already populated (roles=${roleCount}, products=${productCount}); skipping seed.`
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  loadDotEnvIfPresent();
  const { databaseUrl } = resolveEnv();
  run("npx prisma generate");

  if (databaseUrl) {
    try {
      run("npx prisma migrate deploy");
      await seedIfEmpty();
    } catch (err) {
      console.warn(
        "[vercel-build] Warning: DB migration/seed could not complete during build:",
        err instanceof Error ? err.message : String(err)
      );
    }
  } else {
    console.warn(
      "[vercel-build] No database URL found in build env; skipping migrate deploy & seed."
    );
  }

  run("npx next build", { NODE_ENV: "production" });
}

main().catch((err) => {
  console.error("[vercel-build] Build failed:", err);
  process.exit(1);
});
