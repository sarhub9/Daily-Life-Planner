import bcrypt from "bcryptjs";
import { auth } from "@clerk/nextjs/server";
import type { NextRequest } from "next/server";
import type { User } from "@/generated/prisma/client";
import { ApiError } from "./http";
import { resolveAppUser } from "./clerk-app-user";
import { prisma } from "./prisma";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface AuthContext {
  user: User;
  clerkUserId: string;
  maintenanceMode: boolean;
}

async function loadMaintenanceMode(): Promise<boolean> {
  const sys = await prisma.systemSetting.findUnique({ where: { id: "global" } });
  return Boolean(sys?.maintenanceMode);
}

export async function getAuthContext(_req?: Request | NextRequest): Promise<AuthContext | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const user = await resolveAppUser(userId);
  if (!user) return null;

  const maintenanceMode = await loadMaintenanceMode();
  const now = new Date();
  void prisma.user
    .update({
      where: { id: user.id },
      data: { lastActiveAt: now },
    })
    .catch(() => undefined);

  return { user, clerkUserId: userId, maintenanceMode };
}

export async function requireAuth(req?: Request | NextRequest): Promise<AuthContext> {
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

export async function requireSuperAdmin(req?: Request | NextRequest): Promise<AuthContext> {
  const ctx = await requireAuth(req);
  if (ctx.user.role !== "SUPER_ADMIN") {
    throw new ApiError("Forbidden: Super Admin access required", 403);
  }
  return ctx;
}

export async function requirePrimarySuperAdmin(req?: Request | NextRequest): Promise<AuthContext> {
  const ctx = await requireSuperAdmin(req);
  if (!ctx.user.isPrimarySuperAdmin) {
    throw new ApiError("Forbidden: Only the primary Super Admin can assign or revoke roles", 403);
  }
  return ctx;
}