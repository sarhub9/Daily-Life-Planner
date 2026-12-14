import { clerkClient } from "@clerk/nextjs/server";
import type { User } from "@/generated/prisma/client";
import { prisma } from "./prisma";

export type AppRoleMeta = "USER" | "SUPER_ADMIN";

export async function syncClerkPublicMetadata(
  clerkUserId: string,
  user: Pick<User, "role" | "isPrimarySuperAdmin" | "status">,
) {
  const client = await clerkClient();
  await client.users.updateUserMetadata(clerkUserId, {
    publicMetadata: {
      appRole: user.role,
      isPrimarySuperAdmin: user.isPrimarySuperAdmin,
      appStatus: user.status,
    },
  });
}

export async function resolveAppUser(clerkUserId: string): Promise<User | null> {
  const existing = await prisma.user.findFirst({
    where: { clerkUserId, deletedAt: null },
  });
  if (existing) {
    if (existing.status === "SUSPENDED") return null;
    return existing;
  }

  const client = await clerkClient();
  const clerkUser = await client.users.getUser(clerkUserId);
  const primaryEmail = clerkUser.emailAddresses.find(
    (e) => e.id === clerkUser.primaryEmailAddressId,
  )?.emailAddress;
  const email = primaryEmail?.toLowerCase();
  if (!email) return null;

  const externalId = clerkUser.externalId;
  if (externalId) {
    const byExternal = await prisma.user.findFirst({
      where: { id: externalId, deletedAt: null },
    });
    if (byExternal && !byExternal.clerkUserId) {
      const linked = await prisma.user.update({
        where: { id: byExternal.id },
        data: {
          clerkUserId,
          emailVerifiedAt: byExternal.emailVerifiedAt ?? new Date(),
        },
      });
      await syncClerkPublicMetadata(clerkUserId, linked);
      return linked.status === "SUSPENDED" ? null : linked;
    }
  }

  const byEmail = await prisma.user.findFirst({
    where: { email, deletedAt: null },
  });
  if (byEmail) {
    const linked = await prisma.user.update({
      where: { id: byEmail.id },
      data: {
        clerkUserId,
        emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date(),
      },
    });
    await syncClerkPublicMetadata(clerkUserId, linked);
    return linked.status === "SUSPENDED" ? null : linked;
  }

  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    email.split("@")[0] ||
    "User";

  const userCount = await prisma.user.count({ where: { deletedAt: null } });
  const isFirstUser = userCount === 0;

  const created = await prisma.user.create({
    data: {
      clerkUserId,
      name,
      email,
      role: isFirstUser ? "SUPER_ADMIN" : "USER",
      isPrimarySuperAdmin: isFirstUser,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      notificationPref: { create: {} },
      dashboardPref: { create: {} },
    },
  });

  await syncClerkPublicMetadata(clerkUserId, created);
  if (externalId !== created.id) {
    await client.users.updateUser(clerkUserId, { externalId: created.id });
  }

  return created;
}

export async function ensureAppUserFromWebhook(
  clerkUserId: string,
  email: string,
  name: string,
): Promise<User> {
  const normalizedEmail = email.toLowerCase();
  const found = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [{ clerkUserId }, { email: normalizedEmail }],
    },
  });

  if (found) {
    const updated = await prisma.user.update({
      where: { id: found.id },
      data: {
        clerkUserId,
        name: found.name || name,
        emailVerifiedAt: found.emailVerifiedAt ?? new Date(),
      },
    });
    await syncClerkPublicMetadata(clerkUserId, updated);
    const client = await clerkClient();
    await client.users.updateUser(clerkUserId, { externalId: updated.id }).catch(() => undefined);
    return updated;
  }

  const userCount = await prisma.user.count({ where: { deletedAt: null } });
  const isFirstUser = userCount === 0;
  const created = await prisma.user.create({
    data: {
      clerkUserId,
      name,
      email: normalizedEmail,
      role: isFirstUser ? "SUPER_ADMIN" : "USER",
      isPrimarySuperAdmin: isFirstUser,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      notificationPref: { create: {} },
      dashboardPref: { create: {} },
    },
  });
  await syncClerkPublicMetadata(clerkUserId, created);
  const client = await clerkClient();
  await client.users.updateUser(clerkUserId, { externalId: created.id }).catch(() => undefined);
  return created;
}