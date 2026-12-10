import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import type { Platform, Role, Session, User } from "@/generated/prisma/client";
import { ApiError } from "./http";
import {
  DEFAULT_TTL_SECONDS,
  REMEMBER_TTL_SECONDS,
  SESSION_COOKIE_NAME,
  signAccessToken,
  verifyAccessToken,
  type TokenPayload,
} from "./jwt";
import { getPool, prisma } from "./prisma";

export {
  SESSION_COOKIE_NAME,
  signAccessToken,
  verifyAccessToken,
  type TokenPayload,
};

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
  maintenanceMode: boolean;
}

export async function getAuthContext(req?: Request | NextRequest): Promise<AuthContext | null> {
  const token = await extractToken(req);
  if (!token) return null;

  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  // Single SQL JOIN round-trip for session + user + global maintenance flag
  const { rows } = await getPool().query<{
    sid: string;
    s_user_id: string;
    s_token_hash: string;
    s_device_name: string;
    s_platform: Platform;
    s_ip_address: string | null;
    s_location: string | null;
    s_user_agent: string | null;
    s_last_active_at: Date;
    s_expires_at: Date;
    s_revoked_at: Date | null;
    s_created_at: Date;
    u_id: string;
    u_name: string;
    u_email: string;
    u_password_hash: string;
    u_role: Role;
    u_is_primary_super_admin: boolean;
    u_status: User["status"];
    u_email_verified_at: Date | null;
    u_city: string;
    u_timezone: string;
    u_last_active_at: Date;
    u_created_at: Date;
    u_updated_at: Date;
    u_deleted_at: Date | null;
    maintenance_mode: boolean | null;
  }>(
    `SELECT
       s.id AS sid,
       s."userId" AS s_user_id,
       s."tokenHash" AS s_token_hash,
       s."deviceName" AS s_device_name,
       s.platform AS s_platform,
       s."ipAddress" AS s_ip_address,
       s.location AS s_location,
       s."userAgent" AS s_user_agent,
       s."lastActiveAt" AS s_last_active_at,
       s."expiresAt" AS s_expires_at,
       s."revokedAt" AS s_revoked_at,
       s."createdAt" AS s_created_at,
       u.id AS u_id,
       u.name AS u_name,
       u.email AS u_email,
       u."passwordHash" AS u_password_hash,
       u.role AS u_role,
       u."isPrimarySuperAdmin" AS u_is_primary_super_admin,
       u.status AS u_status,
       u."emailVerifiedAt" AS u_email_verified_at,
       u.city AS u_city,
       u.timezone AS u_timezone,
       u."lastActiveAt" AS u_last_active_at,
       u."createdAt" AS u_created_at,
       u."updatedAt" AS u_updated_at,
       u."deletedAt" AS u_deleted_at,
       sys."maintenanceMode" AS maintenance_mode
     FROM "Session" s
     JOIN "User" u ON u.id = s."userId"
     LEFT JOIN "SystemSetting" sys ON sys.id = 'global'
     WHERE s.id = $1
     LIMIT 1`,
    [payload.sid],
  );

  const row = rows[0];
  if (!row || row.s_revoked_at || new Date(row.s_expires_at) <= new Date()) {
    return null;
  }
  if (row.u_deleted_at || row.u_status === "SUSPENDED") {
    return null;
  }

  const session: Session = {
    id: row.sid,
    userId: row.s_user_id,
    tokenHash: row.s_token_hash,
    deviceName: row.s_device_name,
    platform: row.s_platform,
    ipAddress: row.s_ip_address,
    location: row.s_location,
    userAgent: row.s_user_agent,
    lastActiveAt: new Date(row.s_last_active_at),
    expiresAt: new Date(row.s_expires_at),
    revokedAt: row.s_revoked_at ? new Date(row.s_revoked_at) : null,
    createdAt: new Date(row.s_created_at),
  };

  const user: User = {
    id: row.u_id,
    name: row.u_name,
    email: row.u_email,
    passwordHash: row.u_password_hash,
    role: row.u_role,
    isPrimarySuperAdmin: row.u_is_primary_super_admin,
    status: row.u_status,
    emailVerifiedAt: row.u_email_verified_at ? new Date(row.u_email_verified_at) : null,
    city: row.u_city,
    timezone: row.u_timezone,
    lastActiveAt: new Date(row.u_last_active_at),
    createdAt: new Date(row.u_created_at),
    updatedAt: new Date(row.u_updated_at),
    deletedAt: row.u_deleted_at ? new Date(row.u_deleted_at) : null,
  };

  // Update activity timestamps quietly at most every 5 minutes without blocking the response.
  const now = new Date();
  if (now.getTime() - session.lastActiveAt.getTime() > 300_000) {
    void prisma.$transaction([
      prisma.session.update({ where: { id: session.id }, data: { lastActiveAt: now } }),
      prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: now } }),
    ]).catch(() => undefined);
  }

  return {
    user,
    session,
    token,
    maintenanceMode: Boolean(row.maintenance_mode),
  };
}

export async function requireAuth(req: Request | NextRequest): Promise<AuthContext> {
  const ctx = await getAuthContext(req);
  if (!ctx) {
    throw new ApiError("Unauthorized", 401);
  }
  if (ctx.user.status === "PENDING") {
    throw new ApiError("Account is pending approval", 403);
  }
  if (ctx.user.role !== "SUPER_ADMIN" && ctx.maintenanceMode) {
    throw new ApiError("System is currently in maintenance mode", 503);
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
