import { requireSuperAdmin } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { formatRelativeTime, roleToUi } from "@/lib/server/mappers";
import { prisma } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireSuperAdmin(req);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 86_400_000);

    const [
      users,
      totalTasks,
      activeTodayCount,
      sessions,
      recentUsers,
      sysSetting,
      auditLogs,
    ] = await Promise.all([
      prisma.user.findMany({
        where: { deletedAt: null },
        orderBy: [{ isPrimarySuperAdmin: "desc" }, { createdAt: "asc" }],
        include: {
          _count: {
            select: {
              sessions: { where: { revokedAt: null, expiresAt: { gt: now } } },
            },
          },
        },
      }),
      prisma.task.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, lastActiveAt: { gte: startOfToday } } }),
      prisma.session.findMany({
        where: { revokedAt: null, expiresAt: { gt: now } },
        select: { platform: true, lastActiveAt: true },
      }),
      prisma.user.findMany({
        where: { deletedAt: null, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.systemSetting.findUnique({ where: { id: "global" } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    ]);

    const totalPlatformSessions = Math.max(sessions.length, 1);
    const platformCounts = { WEB: 0, ANDROID: 0, IOS: 0 };
    for (const s of sessions) {
      platformCounts[s.platform]++;
    }

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dailyActive = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(sevenDaysAgo.getTime() + idx * 86_400_000);
      const next = new Date(d.getTime() + 86_400_000);
      const dau = users.filter((u) => u.lastActiveAt >= d && u.lastActiveAt < next).length;
      const signups = recentUsers.filter((u) => u.createdAt >= d && u.createdAt < next).length;
      return { day: dayNames[d.getDay()], dau, signups };
    });

    const settings = sysSetting ?? {
      registrationOpen: true,
      twoFactorAdmins: false,
      maintenanceMode: false,
      permissions: {
        USER: {
          manageUsers: false,
          viewAnalytics: false,
          editSettings: false,
          viewAudit: false,
          exportData: false,
        },
      },
    };

    return jsonOk({
      canAssignRoles: user.isPrimarySuperAdmin,
      stats: {
        totalUsers: users.length,
        activeToday: activeTodayCount,
        tasksCreated: totalTasks,
        suspended: users.filter((u) => u.status === "SUSPENDED").length,
        pending: users.filter((u) => u.status === "PENDING").length,
        signupsThisWeek: recentUsers.length,
      },
      dailyActive,
      platforms: [
        { label: "Web", value: Math.round((platformCounts.WEB / totalPlatformSessions) * 100) },
        { label: "Android", value: Math.round((platformCounts.ANDROID / totalPlatformSessions) * 100) },
        { label: "iOS", value: Math.round((platformCounts.IOS / totalPlatformSessions) * 100) },
      ],
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: roleToUi(u.role),
        isPrimarySuperAdmin: u.isPrimarySuperAdmin,
        status: u.status.toLowerCase() as "active" | "suspended" | "pending",
        joined: u.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        lastActive: formatRelativeTime(u.lastActiveAt),
        devices: u._count.sessions,
      })),
      settings: {
        registration: settings.registrationOpen,
        twoFactor: settings.twoFactorAdmins,
        maintenance: settings.maintenanceMode,
      },
      permissions: settings.permissions,
      auditLogs: auditLogs.map((l) => ({
        id: l.id,
        actor: l.actorName,
        action: l.action,
        target: l.target,
        time: formatRelativeTime(l.createdAt),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
