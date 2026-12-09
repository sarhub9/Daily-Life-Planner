import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": process.env.CORS_ORIGIN || "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Platform, X-Device-Name",
};

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: CORS_HEADERS });
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { error: message, ...(details !== undefined ? { details } : {}) },
    { status, headers: CORS_HEADERS },
  );
}

export function corsOptions() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError("Invalid JSON request body", 400);
  }
  return schema.parse(raw);
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function handleApiError(err: unknown) {
  if (err instanceof ApiError) {
    return jsonError(err.message, err.status, err.details);
  }
  if (err instanceof ZodError) {
    return jsonError("Validation failed", 400, err.flatten());
  }
  if (err instanceof Error) {
    if (err.message.includes("DATABASE_URL is not configured")) {
      return jsonError(err.message, 503);
    }
    const prismaCode = (err as { code?: string }).code;
    if (prismaCode === "P2002") {
      return jsonError("A record with that unique value already exists", 409);
    }
    if (prismaCode === "P2025") {
      return jsonError("Record not found", 404);
    }
    console.error("[API Error]", err);
    return jsonError(err.message || "Internal server error", 500);
  }
  return jsonError("Internal server error", 500);
}
