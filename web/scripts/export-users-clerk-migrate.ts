/**
 * Exports local Prisma users (bcrypt passwords) for `clerk migrate import`.
 * Run from web/: npx tsx scripts/export-users-clerk-migrate.ts
 * Then (after `clerk auth login` + link): npx clerk@latest migrate import .clerk/dlp-users-export.json --dry-run
 */
import "dotenv/config";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL || process.env.DATABASE_URL_POOLED;
if (!connectionString) {
  console.error("DATABASE_URL or DATABASE_URL_POOLED is required");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });

async function main() {
  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
  });

  const envelope = {
    clerkMigrate: 1 as const,
    source: "daily-life-planner",
    users: users.map((u) => {
      const parts = u.name.trim().split(/\s+/);
      const firstName = parts[0] || u.name;
      const lastName = parts.slice(1).join(" ") || undefined;
      return {
        sourceId: u.id,
        externalId: u.id,
        emailAddress: [u.email],
        firstName,
        ...(lastName ? { lastName } : {}),
        ...(u.passwordHash
          ? { passwordDigest: u.passwordHash, passwordHasher: "bcrypt" as const }
          : {}),
        publicMetadata: {
          appRole: u.role,
          isPrimarySuperAdmin: u.isPrimarySuperAdmin,
          appStatus: u.status,
        },
        ...(u.emailVerifiedAt ? { verified: true } : {}),
      };
    }),
  };

  const dir = path.join(process.cwd(), ".clerk");
  mkdirSync(dir, { recursive: true });
  const out = path.join(dir, "dlp-users-export.json");
  writeFileSync(out, JSON.stringify(envelope, null, 2), "utf8");
  console.log(`Wrote ${users.length} users to ${out}`);
  console.log("Next: npx clerk@latest migrate import .clerk/dlp-users-export.json --source scripts/clerk-migrate-source.mjs --dry-run");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());