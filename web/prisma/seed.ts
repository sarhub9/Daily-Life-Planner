import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run prisma/seed.ts");
}

const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });

function dayAt(offsetDays: number, hour = 9, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function main() {
  const adminName = process.env.SEED_SUPER_ADMIN_NAME || "Tanzeel Naveed";
  const adminEmail = (process.env.SEED_SUPER_ADMIN_EMAIL || "tanzeel@dailyplanner.app").toLowerCase();
  const adminPass = process.env.SEED_SUPER_ADMIN_PASSWORD || "ChangeMe123!";
  const passwordHash = await bcrypt.hash(adminPass, 12);

  await prisma.systemSetting.upsert({
    where: { id: "global" },
    update: {},
    create: {
      id: "global",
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
    },
  });

  const primaryAdmin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: "SUPER_ADMIN",
      isPrimarySuperAdmin: true,
      status: "ACTIVE",
    },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: "SUPER_ADMIN",
      isPrimarySuperAdmin: true,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      city: "Lahore",
      timezone: "Asia/Karachi",
    },
  });

  // Ensure sample user accounts exist
  const demoPassHash = await bcrypt.hash("UserPass123!", 12);
  const sampleUsers = [
    { name: "Hamza Ali", email: "hamza@dailyplanner.app", status: "ACTIVE" as const },
    { name: "Sara Khan", email: "sara.khan@mail.com", status: "ACTIVE" as const },
    { name: "Omar Farooq", email: "omar.f@mail.com", status: "SUSPENDED" as const },
    { name: "Ayesha Malik", email: "ayesha@mail.com", status: "PENDING" as const },
  ];

  for (const u of sampleUsers) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        name: u.name,
        email: u.email,
        passwordHash: demoPassHash,
        role: "USER",
        isPrimarySuperAdmin: false,
        status: u.status,
        emailVerifiedAt: u.status === "ACTIVE" ? new Date() : null,
      },
    });
  }

  const existingTasks = await prisma.task.count({ where: { userId: primaryAdmin.id } });
  if (existingTasks === 0) {
    const heroTask = await prisma.task.create({
      data: {
        userId: primaryAdmin.id,
        title: "Design landing page hero",
        description: "Finalize copy and illustration for the new hero section.",
        priority: "HIGH",
        status: "IN_PROGRESS",
        category: "Work",
        tags: ["design", "web"],
        dueDate: dayAt(0, 17, 0),
        attachments: 2,
        subtasks: {
          create: [
            { title: "Write headline options", done: true, position: 0 },
            { title: "Pick illustration style", done: true, position: 1 },
            { title: "Review with team", done: false, position: 2 },
          ],
        },
      },
    });

    await prisma.task.createMany({
      data: [
        {
          userId: primaryAdmin.id,
          title: "Prepare weekly sprint report",
          priority: "LOW",
          status: "TODO",
          category: "Work",
          tags: ["report"],
          dueDate: dayAt(0, 18, 0),
          recurring: "Every Friday",
        },
        {
          userId: primaryAdmin.id,
          title: "Book dentist appointment",
          priority: "MEDIUM",
          status: "TODO",
          category: "Health",
          tags: ["health"],
          dueDate: dayAt(1, 12, 0),
        },
        {
          userId: primaryAdmin.id,
          title: "Pay electricity bill",
          priority: "URGENT",
          status: "TODO",
          category: "Finance",
          tags: ["bills"],
          dueDate: dayAt(-1, 12, 0),
          attachments: 1,
        },
        {
          userId: primaryAdmin.id,
          title: "Read 30 pages of Atomic Habits",
          priority: "LOW",
          status: "DONE",
          category: "Learning",
          tags: ["reading"],
          dueDate: dayAt(0, 21, 0),
          completedAt: new Date(),
        },
        {
          userId: primaryAdmin.id,
          title: "Build dashboard widgets",
          description: "Frontend widgets for the dashboard customization feature.",
          priority: "LOW",
          status: "REVIEW",
          category: "Work",
          tags: ["frontend", "react"],
          dueDate: dayAt(2, 17, 0),
          dependsOnId: heroTask.id,
          dependsOnTitle: heroTask.title,
        },
      ],
    });

    await prisma.calendarEvent.createMany({
      data: [
        {
          userId: primaryAdmin.id,
          title: "Morning Standup",
          startAt: dayAt(0, 9, 0),
          endAt: dayAt(0, 9, 30),
          type: "MEETING",
          recurring: "Daily",
        },
        {
          userId: primaryAdmin.id,
          title: "Deep Work: Hero Design",
          startAt: dayAt(0, 10, 0),
          endAt: dayAt(0, 12, 0),
          type: "FOCUS",
        },
        {
          userId: primaryAdmin.id,
          title: "Client review call",
          startAt: dayAt(0, 15, 0),
          endAt: dayAt(0, 16, 0),
          type: "MEETING",
          location: "Zoom",
        },
        {
          userId: primaryAdmin.id,
          title: "Dentist appointment",
          startAt: dayAt(1, 11, 0),
          endAt: dayAt(1, 12, 0),
          type: "APPOINTMENT",
          location: "Smile Clinic",
        },
        {
          userId: primaryAdmin.id,
          title: "1:1 with manager",
          startAt: dayAt(1, 11, 30),
          endAt: dayAt(1, 12, 30),
          type: "MEETING",
        },
      ],
    });

    const habitMed = await prisma.habit.create({
      data: {
        userId: primaryAdmin.id,
        name: "Morning meditation",
        icon: "MIND",
        frequency: "Daily",
        routine: "MORNING",
        target: "10 min",
        reminder: "6:30 AM",
        streak: 8,
        bestStreak: 14,
      },
    });
    const habitRead = await prisma.habit.create({
      data: {
        userId: primaryAdmin.id,
        name: "Read 20 pages",
        icon: "READ",
        frequency: "Daily",
        routine: "EVENING",
        target: "20 pages",
        reminder: "9:30 PM",
        streak: 30,
        bestStreak: 30,
      },
    });

    const logData = [];
    for (let i = 1; i <= 8; i++) {
      logData.push({ habitId: habitMed.id, userId: primaryAdmin.id, date: isoDate(-i), completed: true });
    }
    for (let i = 0; i < 14; i++) {
      logData.push({ habitId: habitRead.id, userId: primaryAdmin.id, date: isoDate(-i), completed: true });
    }
    await prisma.habitLog.createMany({ data: logData, skipDuplicates: true });

    await prisma.goal.create({
      data: {
        userId: primaryAdmin.id,
        title: "Launch personal portfolio",
        category: "Career",
        term: "SHORT",
        target: "Publish site",
        deadline: dayAt(30, 17, 0),
        progress: 75,
        milestones: {
          create: [
            { title: "Pick design direction", done: true, position: 0 },
            { title: "Write case studies", done: true, position: 1 },
            { title: "Build pages", done: true, position: 2 },
            { title: "Deploy and share", done: false, position: 3 },
          ],
        },
      },
    });

    await prisma.note.createMany({
      data: [
        {
          userId: primaryAdmin.id,
          title: "Product ideas brainstorm",
          excerpt: "Dashboard widgets that users can rearrange, a focus timer, mood overlay on the calendar…",
          body: "Dashboard widgets that users can rearrange.\n\n• Focus timer with ambient sounds\n• Mood overlay on the calendar\n• Weekly review template",
          folder: "Work",
          tags: ["ideas", "product"],
          kind: "NOTE",
          pinned: true,
          linkedTaskId: heroTask.id,
        },
        {
          userId: primaryAdmin.id,
          title: "Feeling grateful today",
          excerpt: "Morning walk was great. Finished the hero design draft…",
          body: "Morning walk was great. Finished the hero design draft.",
          folder: "Journal",
          tags: ["gratitude"],
          kind: "JOURNAL",
          mood: 5,
        },
      ],
    });

    await prisma.appNotification.createMany({
      data: [
        {
          userId: primaryAdmin.id,
          title: "Client review call in 30 minutes",
          body: "Zoom · 3:00 PM",
          kind: "REMINDER",
          unread: true,
        },
        {
          userId: primaryAdmin.id,
          title: "Pay electricity bill is overdue",
          body: "Was due yesterday",
          kind: "TASK",
          unread: true,
        },
      ],
    });

    await prisma.auditLog.create({
      data: {
        actorId: primaryAdmin.id,
        actorName: primaryAdmin.name,
        action: "Initialized primary Super Admin",
        target: primaryAdmin.email,
      },
    });
  }

  console.log(`Seed complete. Primary Super Admin: ${primaryAdmin.email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
