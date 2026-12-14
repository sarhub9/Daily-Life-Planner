import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE_NAME = "dlp_token";
export const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const REMEMBER_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface TokenPayload {
  sub: string;
  sid: string;
  role: "USER" | "SUPER_ADMIN";
  isPrimarySuperAdmin: boolean;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "dev-only-insecure-secret-change-in-env";
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(
  payload: TokenPayload,
  ttlSeconds = DEFAULT_TTL_SECONDS,
): Promise<string> {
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
      role: payload.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER",
      isPrimarySuperAdmin: Boolean(payload.isPrimarySuperAdmin),
    };
  } catch {
    return null;
  }
}
