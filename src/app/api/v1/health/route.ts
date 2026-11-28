import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveDatabaseUrls } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const { databaseUrl } = resolveDatabaseUrls();
  if (!databaseUrl) {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        code: "MISSING_DATABASE_URL",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  try {
    await db.role.count();
    return NextResponse.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code ?? "DB_ERROR")
        : "DB_ERROR";
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        code,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
