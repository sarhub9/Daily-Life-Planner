import { requireSuperAdmin } from "@/lib/server/auth";
import { corsOptions, handleApiError, jsonOk } from "@/lib/server/http";
import { formatRelativeTime, roleToUi } from "@/lib/server/mappers";
import { getPool } from "@/lib/server/prisma";

export async function OPTIONS() {
  return corsOptions();
}

export async function GET(req: Request) {
  try {
    const { user } = await requireSuperAdmin(req);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 86_400_000);

    // Execute all admin overview queries in a single PostgreSQL round-trip.
    const { rows } = await getPool().query<{
      users: Array<{
        id: string;
        name: string;
        email: string;
        role: "USER" | "SUPER_ADMIN";
        isPrimarySuperAdmin: boolean;
        status: "ACTIVE" | "SUSPENDED" | "PENDING";
        lastActiveAt: string;
        createdAt: string;
        devices: number;
      }>;
      total_tasks: number;
      sessions: Array<{ platform: "WEB" | "ANDROID" | "IOS" }>;
      settings: {
        registrationOpen: boolean;
        twoFactorAdmins: boolean;
        maintenanceMode: boolean;
        permissions: unknown;
      } | null;
      audit_logs: Array<{
        id: string;
        actorName: string;
        action: string;
        target: string;
        createdAt: string;
      }>;
    }>(
      `SELECT
        COALESCE((
          SELECT json_agg(u_row) FROM (
            SELECT
              u.id, u.name, u.email, u.role, u."isPrimarySuperAdmin", u.status,
              u."lastActiveAt", u."createdAt",
              (
                SELECT COUNT(*)::int FROM "Session" s
                WHERE s."userId" = u.id AND s."revokedAt" IS NULL AND s."expiresAt" > NOW()
              ) AS devices
            FROM "User" u
            WHERE u."deletedAt" IS NULL
            ORDER BY u."isPrimarySuperAdmin" DESC, u."createdAt" ASC
          ) u_row
        ), '[]'::json) AS users,
        (SELECT COUNT(*)::int FROM "Task" t WHERE t."deletedAt" IS NULL) AS total_tasks,
        COALESCE((
          SELECT json_agg(json_build_object('platform', s.platform))
          FROM "Session" s
          WHERE s."revokedAt" IS NULL AND s."expiresAt" > NOW()
        ), '[]'::json) AS sessions,
        (
          SELECT row_to_json(sys) FROM "SystemSetting" sys WHERE sys.id = 'global' LIMIT 1
        ) AS settings,
        COALESCE((
          SELECT json_agg(l_row) FROM (
            SELECT id, "actorName", action, target, "createdAt"
            FROM "AuditLog"
            ORDER BY "createdAt" DESC
            LIMIT 20
          ) l_row
        ), '[]'::json) AS audit_logs`,
    );

    const data = rows[0];
    const users = data?.users ?? [];
    const sessions = data?.sessions ?? [];
    const auditLogs = data?.audit_logs ?? [];
    const totalTasks = data?.total_tasks ?? 0;

    const activeTodayCount = users.filter((u) => new Date(u.lastActiveAt) >= startOfToday).length;
    const recentUsers = users.filter((u) => new Date(u.createdAt) >= sevenDaysAgo);

    const totalPlatformSessions = Math.max(sessions.length, 1);
    const platformCounts = { WEB: 0, ANDROID: 0, IOS: 0 };
    for (const s of sessions) {
      platformCounts[s.platform]++;
    }

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dailyActive = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(sevenDaysAgo.getTime() + idx * 86_400_000);
      const next = new Date(d.getTime() + 86_400_000);
      const dau = users.filter((u) => {
        const la = new Date(u.lastActiveAt);
        return la >= d && la < next;
      }).length;
      const signups = recentUsers.filter((u) => {
        const ca = new Date(u.createdAt);
        return ca >= d && ca < next;
      }).length;
      return { day: dayNames[d.getDay()], dau, signups };
    });

    const settings = data?.settings ?? {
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
        joined: new Date(u.createdAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
        lastActive: formatRelativeTime(new Date(u.lastActiveAt)),
        devices: u.devices,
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
        time: formatRelativeTime(new Date(l.createdAt)),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
