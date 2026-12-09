import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import type { Platform, Role, Session, User } from "@/generated/prisma/client";
import { ApiError } from "./http";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "dlp_token";
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const REMEMBER_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "dev-only-insecure-secret-change-in-env";
  return new TextEncoder().encode(secret);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface TokenPayload {
  sub: string;
  sid: string;
  role: Role;
  isPrimarySuperAdmin: boolean;
}

export async function signAccessToken(payload: TokenPayload, ttlSeconds = DEFAULT_TTL_SECONDS): Promise<string> {
  return new SignJWT({
    sid: payload.sid,
    role: payload.role,
    isPrimarySuperAdmin: payload.isPrimarySuperAdmin,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(getJwtSecret());
}

export async function verifyAccessToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.sid !== "string") return null;
    return {
      sub: payload.sub,
      sid: payload.sid,
      role: (payload.role as Role) || "USER",
      isPrimarySuperAdmin: Boolean(payload.isPrimarySuperAdmin),
    };
  } catch {
    return null;
  }
}

export function detectPlatform(req: Request | NextRequest): Platform {
  const header = req.headers.get("x-platform")?.toUpperCase();
  if (header === "ANDROID" || header === "IOS" || header === "WEB") {
    return header;
  }
  const ua = (req.headers.get("user-agent") || "").toLowerCase();
  if (ua.includes("android") && ua.includes("expo")) return "ANDROID";
  if ((ua.includes("iphone") || ua.includes("ipad")) && ua.includes("expo")) return "IOS";
  return "WEB";
}

export function detectDeviceName(req: Request | NextRequest): string {
  const custom = req.headers.get("x-device-name");
  if (custom) return custom.slice(0, 80);
  const ua = req.headers.get("user-agent") || "";
  if (!ua) return "Unknown device";
  if (ua.includes("Expo")) return "Expo Mobile App";
  if (ua.includes("Chrome") && ua.includes("Windows")) return "Chrome on Windows";
  if (ua.includes("Chrome") && ua.includes("Mac")) return "Chrome on macOS";
  if (ua.includes("Safari") && ua.includes("iPhone")) return "Safari on iPhone";
  if (ua.includes("Firefox")) return "Firefox";
  return ua.slice(0, 60);
}

export function getClientIp(req: Request | NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip");
}

export async function createSession(
  user: Pick<User, "id" | "role" | "isPrimarySuperAdmin">,
  req: Request | NextRequest,
  rememberMe = true,
) {
  const ttlSeconds = rememberMe ? REMEMBER_TTL_SECONDS : DEFAULT_TTL_SECONDS;
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
  const rawSeed = generateOpaqueToken(24);
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawSeed),
      deviceName: detectDeviceName(req),
      platform: detectPlatform(req),
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent")?.slice(0, 255) || null,
      expiresAt,
    },
  });

  const token = await signAccessToken(
    {
      sub: user.id,
      sid: session.id,
      role: user.role,
      isPrimarySuperAdmin: user.isPrimarySuperAdmin,
    },
    ttlSeconds,
  );

  await prisma.session.update({
    where: { id: session.id },
    data: { tokenHash: hashToken(token) },
  });

  return { token, session, ttlSeconds };
}

export function attachSessionCookie(res: NextResponse, token: string, ttlSeconds: number) {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ttlSeconds,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function extractToken(req?: Request | NextRequest): Promise<string | null> {
  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      return authHeader.slice(7).trim();
    }
    if ("cookies" in req && typeof req.cookies?.get === "function") {
      const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
      if (cookieToken) return cookieToken;
    }
  }
  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE_NAME)?.value || null;
  } catch {
    return null;
  }
}

export interface AuthContext {
  user: User;
  session: Session;
  token: string;
}

export async function getAuthContext(req?: Request | NextRequest): Promise<AuthContext | null> {
  const token = await extractToken(req);
  if (!token) return null;

  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  const session = await prisma.session.findUnique({
    where: { id: payload.sid },
    include: { user: true },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }
  if (session.user.deletedAt || session.user.status === "SUSPENDED") {
    return null;
  }

  // Update activity timestamps quietly without blocking the request on failure
  const now = new Date();
  if (now.getTime() - session.lastActiveAt.getTime() > 60_000) {
    void prisma.$transaction([
      prisma.session.update({ where: { id: session.id }, data: { lastActiveAt: now } }),
      prisma.user.update({ where: { id: session.user.id }, data: { lastActiveAt: now } }),
    ]).catch(() => undefined);
  }

  return { user: session.user, session, token };
}

export async function requireAuth(req: Request | NextRequest): Promise<AuthContext> {
  const ctx = await getAuthContext(req);
  if (!ctx) {
    throw new ApiError("Unauthorized", 401);
  }
  if (ctx.user.status === "PENDING") {
    throw new ApiError("Account is pending approval", 403);
  }
  if (ctx.user.role !== "SUPER_ADMIN") {
    const sys = await prisma.systemSetting.findUnique({ where: { id: "global" } });
    if (sys?.maintenanceMode) {
      throw new ApiError("System is currently in maintenance mode", 503);
    }
  }
  return ctx;
}

export async function requireSuperAdmin(req: Request | NextRequest): Promise<AuthContext> {
  const ctx = await requireAuth(req);
  if (ctx.user.role !== "SUPER_ADMIN") {
    throw new ApiError("Forbidden: Super Admin access required", 403);
  }
  return ctx;
}

export async function requirePrimarySuperAdmin(req: Request | NextRequest): Promise<AuthContext> {
  const ctx = await requireSuperAdmin(req);
  if (!ctx.user.isPrimarySuperAdmin) {
    throw new ApiError("Forbidden: Only the primary Super Admin can assign or revoke roles", 403);
  }
  return ctx;
}
