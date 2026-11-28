import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { resolveDatabaseUrls } from "@/lib/env";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function isDatabaseUnavailableError(err: unknown): boolean {
  if (!resolveDatabaseUrls().databaseUrl) {
    return true;
  }
  if (typeof err !== "object" || err === null) return false;
  const name = "name" in err ? String((err as { name?: unknown }).name ?? "") : "";
  const code = "code" in err ? String((err as { code?: unknown }).code ?? "") : "";
  const message =
    err instanceof Error ? err.message : String((err as { message?: unknown }).message ?? "");

  if (
    name === "PrismaClientInitializationError" ||
    code === "P1001" ||
    code === "P1002" ||
    code === "P1003" ||
    code === "P1017" ||
    code === "P2021" ||
    code === "P2022"
  ) {
    return true;
  }

  return (
    message.includes("Environment variable not found: DATABASE_URL") ||
    message.includes("Environment variable not found: DIRECT_URL") ||
    message.includes("Can't reach database server") ||
    message.includes("the URL must start with the protocol")
  );
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function apiError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Please check the submitted fields and try again.",
          details: err.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
      },
      { status: 400 }
    );
  }

  if (isDatabaseUnavailableError(err)) {
    console.warn("[API_DB_UNAVAILABLE]", err instanceof Error ? err.message : String(err));
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message:
            "Database service is not connected on this deployment yet. Connect PostgreSQL in Vercel Storage to enable live persistence.",
        },
      },
      { status: 503 }
    );
  }

  console.error("[API_ERROR]", err);
  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to complete this request right now.",
      },
    },
    { status: 500 }
  );
}
