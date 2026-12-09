import type {
  AdminUser,
  AppNotification,
  AuditLog,
  CalendarEvent,
  Goal,
  Habit,
  Note,
  Task,
} from "./types";

export const currentUser = {
  name: "Tanzeel Naveed",
  first: "Tanzeel",
  email: "tanzeel@dailyplanner.app",
  // Only a Super Admin sees the Super Admin page. Swap for the real role from the API.
  role: "Super Admin" as "Super Admin" | "Admin" | "User",
  city: "Lahore",
  temp: 24,
  condition: "Sunny",
};

export const categories = ["Work", "Personal", "Health", "Learning", "Finance", "Home"];

export const tasks: Task[] = [
  {
    id: "t1",
    title: "Design landing page hero",
    description: "Finalize copy and illustration for the new hero section.",
    priority: "high",
    status: "in-progress",
    category: "Work",
    tags: ["design", "web"],
    dueOffset: 0,
    subtasks: [
      { id: "s1", title: "Write headline options", done: true },
      { id: "s2", title: "Pick illustration style", done: true },
      { id: "s3", title: "Review with team", done: false },
    ],
    attachments: 2,
  },
  {
    id: "t2",
    title: "Prepare weekly sprint report",
    priority: "low",
    status: "todo",
    category: "Work",
    tags: ["report"],
    dueOffset: 0,
    recurring: "Every Friday",
    subtasks: [],
    attachments: 0,
  },
  {
    id: "t3",
    title: "Book dentist appointment",
    priority: "medium",
    status: "todo",
    category: "Health",
    tags: ["health"],
    dueOffset: 1,
    subtasks: [],
    attachments: 0,
  },
  {
    id: "t4",
    title: "Pay electricity bill",
    priority: "urgent",
    status: "todo",
    category: "Finance",
    tags: ["bills"],
    dueOffset: -1,
    subtasks: [],
    attachments: 1,
  },
  {
    id: "t5",
    title: "Read 30 pages of Atomic Habits",
    priority: "low",
    status: "done",
    category: "Learning",
    tags: ["reading"],
    dueOffset: 0,
    subtasks: [],
    attachments: 0,
  },
  {
    id: "t6",
    title: "Build dashboard widgets",
    description: "Frontend widgets for the dashboard customization feature.",
    priority: "low",
    status: "review",
    category: "Work",
    tags: ["frontend", "react"],
    dueOffset: 2,
    subtasks: [
      { id: "s4", title: "Task widget", done: true },
      { id: "s5", title: "Habit widget", done: true },
      { id: "s6", title: "Weather widget", done: false },
      { id: "s7", title: "Drag to reorder", done: false },
    ],
    attachments: 0,
    dependsOn: "Design landing page hero",
  },
  {
    id: "t7",
    title: "Grocery shopping",
    priority: "medium",
    status: "done",
    category: "Home",
    tags: ["errands"],
    dueOffset: 0,
    subtasks: [
      { id: "s8", title: "Vegetables", done: true },
      { id: "s9", title: "Milk and eggs", done: true },
    ],
    attachments: 0,
  },
  {
    id: "t8",
    title: "Plan weekend trip itinerary",
    priority: "low",
    status: "todo",
    category: "Personal",
    tags: ["travel"],
    dueOffset: 4,
    subtasks: [],
    attachments: 3,
  },
  {
    id: "t9",
    title: "Complete React course module 6",
    priority: "medium",
    status: "in-progress",
    category: "Learning",
    tags: ["course"],
    dueOffset: 3,
    recurring: "Every weekday",
    subtasks: [],
    attachments: 0,
  },
  {
    id: "t10",
    title: "Review quarterly budget",
    priority: "high",
    status: "review",
    category: "Finance",
    tags: ["budget"],
    dueOffset: 5,
    subtasks: [],
    attachments: 1,
  },
];

export const events: CalendarEvent[] = [
  { id: "e1", title: "Morning Standup", dayOffset: 0, start: 9, end: 9.5, type: "meeting", recurring: "Daily" },
  { id: "e2", title: "Deep Work: Hero Design", dayOffset: 0, start: 10, end: 12, type: "focus" },
  { id: "e3", title: "Lunch with Sarah", dayOffset: 0, start: 13, end: 14, type: "personal", location: "Cafe Atlanta" },
  { id: "e4", title: "Client review call", dayOffset: 0, start: 15, end: 16, type: "meeting", location: "Zoom" },
  { id: "e5", title: "Gym session", dayOffset: 0, start: 18, end: 19, type: "personal" },
  { id: "e6", title: "Dentist appointment", dayOffset: 1, start: 11, end: 12, type: "appointment", location: "Smile Clinic" },
  { id: "e7", title: "Morning standup", dayOffset: 1, start: 9, end: 9.5, type: "meeting", recurring: "Daily" },
  { id: "e8", title: "Sprint planning", dayOffset: 2, start: 10, end: 11.5, type: "meeting" },
  { id: "e9", title: "Focus block", dayOffset: 2, start: 14, end: 16, type: "block" },
  { id: "e10", title: "Team retro", dayOffset: 3, start: 16, end: 17, type: "meeting" },
  { id: "e11", title: "Yoga class", dayOffset: 3, start: 7, end: 8, type: "personal" },
  { id: "e12", title: "Weekend trip prep", dayOffset: 4, start: 19, end: 20, type: "personal" },
  { id: "e13", title: "Design sync", dayOffset: -1, start: 11, end: 12, type: "meeting" },
  { id: "e14", title: "Budget review", dayOffset: 5, start: 13, end: 14.5, type: "appointment" },
  // intentional conflict with e4 for conflict-detection demo
  { id: "e15", title: "1:1 with manager", dayOffset: 1, start: 11.5, end: 12.5, type: "meeting" },
];

function hist(seed: number, rate: number): number[] {
  const out: number[] = [];
  let s = seed;
  for (let i = 0; i < 28; i++) {
    s = (s * 9301 + 49297) % 233280;
    out.push(s / 233280 < rate ? 1 : 0);
  }
  return out;
}

export const habits: Habit[] = [
  { id: "h1", name: "Gym workout", icon: "fitness", frequency: "Mon, Wed, Fri", routine: "evening", streak: 12, best: 21, target: "3x / week", reminder: "6:00 PM", history: hist(3, 0.8), doneToday: true },
  { id: "h2", name: "Read 20 pages", icon: "read", frequency: "Daily", routine: "evening", streak: 30, best: 30, target: "20 pages", reminder: "9:30 PM", history: hist(5, 0.92), doneToday: true },
  { id: "h3", name: "Morning meditation", icon: "mind", frequency: "Daily", routine: "morning", streak: 8, best: 14, target: "10 min", reminder: "6:30 AM", history: hist(8, 0.7), doneToday: false },
  { id: "h4", name: "Drink 8 glasses of water", icon: "water", frequency: "Daily", routine: "anytime", streak: 5, best: 18, target: "8 glasses", history: hist(13, 0.65), doneToday: false },
  { id: "h5", name: "Plan the day", icon: "plan", frequency: "Weekdays", routine: "morning", streak: 16, best: 25, target: "5 min", reminder: "8:00 AM", history: hist(21, 0.85), doneToday: true },
  { id: "h6", name: "No screens before bed", icon: "sleep", frequency: "Daily", routine: "evening", streak: 3, best: 9, target: "30 min", reminder: "10:00 PM", history: hist(34, 0.55), doneToday: false },
];

export const goals: Goal[] = [
  {
    id: "g1",
    title: "Launch personal portfolio",
    category: "Career",
    term: "short",
    progress: 72,
    target: "Publish site",
    deadline: "Jan 15",
    milestones: [
      { id: "m1", title: "Pick design direction", done: true },
      { id: "m2", title: "Write case studies", done: true },
      { id: "m3", title: "Build pages", done: true },
      { id: "m4", title: "Deploy and share", done: false },
    ],
  },
  {
    id: "g2",
    title: "Run a half marathon",
    category: "Health",
    term: "long",
    progress: 45,
    target: "21 km",
    deadline: "Jun 30",
    milestones: [
      { id: "m5", title: "Run 5 km without stopping", done: true },
      { id: "m6", title: "Run 10 km", done: true },
      { id: "m7", title: "Run 15 km", done: false },
      { id: "m8", title: "Race day", done: false },
    ],
  },
  {
    id: "g3",
    title: "Read 24 books this year",
    category: "Learning",
    term: "long",
    progress: 83,
    target: "24 books",
    deadline: "Dec 31",
    milestones: [
      { id: "m9", title: "6 books", done: true },
      { id: "m10", title: "12 books", done: true },
      { id: "m11", title: "18 books", done: true },
      { id: "m12", title: "24 books", done: false },
    ],
  },
  {
    id: "g4",
    title: "Save for emergency fund",
    category: "Finance",
    term: "long",
    progress: 58,
    target: "$5,000",
    deadline: "Sep 30",
    milestones: [
      { id: "m13", title: "$1,000", done: true },
      { id: "m14", title: "$2,500", done: true },
      { id: "m15", title: "$4,000", done: false },
      { id: "m16", title: "$5,000", done: false },
    ],
  },
  {
    id: "g5",
    title: "Learn conversational Spanish",
    category: "Learning",
    term: "short",
    progress: 30,
    target: "B1 level",
    deadline: "Apr 10",
    milestones: [
      { id: "m17", title: "Finish A1 course", done: true },
      { id: "m18", title: "Finish A2 course", done: false },
      { id: "m19", title: "First 15-min conversation", done: false },
    ],
  },
];

export const notes: Note[] = [
  {
    id: "n1",
    title: "Product ideas brainstorm",
    excerpt: "Dashboard widgets that users can rearrange, a focus timer, mood overlay on the calendar…",
    body: "Dashboard widgets that users can rearrange.\n\n• Focus timer with ambient sounds\n• Mood overlay on the calendar\n• Weekly review template\n\nNeed to validate with five users next week.",
    folder: "Work",
    tags: ["ideas", "product"],
    updated: "Today, 9:12 AM",
    kind: "note",
    linkedTask: "Design landing page hero",
    pinned: true,
  },
  {
    id: "n2",
    title: "Meeting notes: client kickoff",
    excerpt: "Goals for Q1, success metrics, communication cadence and who owns what…",
    body: "Goals for Q1 and success metrics.\n\nCadence: weekly Tuesday call, async updates on Friday.\nOwners: design (Emily), dev (Hamza), PM (Sara).",
    folder: "Work",
    tags: ["meeting"],
    updated: "Yesterday",
    kind: "note",
  },
  {
    id: "n3",
    title: "Grocery & meal prep",
    excerpt: "Oats, bananas, chickpeas, spinach, greek yogurt, olive oil, lemons…",
    body: "Oats, bananas, chickpeas, spinach, greek yogurt, olive oil, lemons.\n\nMeal prep Sunday: lentil soup + roasted veggies.",
    folder: "Personal",
    tags: ["home", "food"],
    updated: "Mon",
    kind: "note",
  },
  {
    id: "n4",
    title: "Feeling grateful today",
    excerpt: "Morning walk was great. Finished the hero design draft and had a lovely lunch with Sarah…",
    body: "Morning walk was great. Finished the hero design draft and had a lovely lunch with Sarah.\n\nThree things I'm grateful for:\n1. Good health\n2. Supportive friends\n3. A calm morning routine\n\nTomorrow: start the dashboard widgets early.",
    folder: "Journal",
    tags: ["gratitude"],
    updated: "Today, 8:40 PM",
    kind: "journal",
    mood: 5,
  },
  {
    id: "n5",
    title: "A slow, tired day",
    excerpt: "Didn't sleep well. Skipped the gym but kept up reading and meditation…",
    body: "Didn't sleep well. Skipped the gym but kept up reading and meditation. Small wins count.",
    folder: "Journal",
    tags: ["reflection"],
    updated: "Yesterday",
    kind: "journal",
    mood: 2,
  },
  {
    id: "n6",
    title: "Weekend trip checklist",
    excerpt: "Passport, chargers, hiking shoes, rain jacket, camera, snacks…",
    body: "Passport, chargers, hiking shoes, rain jacket, camera, snacks.",
    folder: "Personal",
    tags: ["travel"],
    updated: "Sun",
    kind: "note",
  },
  {
    id: "n7",
    title: "Steady progress",
    excerpt: "Shipped two widgets today. Mood was good, energy a little low in the afternoon…",
    body: "Shipped two widgets today. Mood was good, energy a little low in the afternoon.",
    folder: "Journal",
    tags: ["work"],
    updated: "Sat",
    kind: "journal",
    mood: 4,
  },
];

export const noteFolders = ["All notes", "Work", "Personal", "Journal"];

export const notifications: AppNotification[] = [
  { id: "a1", title: "Client review call in 30 minutes", body: "Zoom · 3:00 PM", time: "2:30 PM", kind: "reminder", unread: true },
  { id: "a2", title: "Pay electricity bill is overdue", body: "Was due yesterday", time: "9:00 AM", kind: "task", unread: true },
  { id: "a3", title: "Keep your 30 day reading streak!", body: "Read 20 pages tonight", time: "Yesterday", kind: "habit", unread: true },
  { id: "a4", title: "Weekly report is ready", body: "You completed 82% of tasks last week", time: "Mon", kind: "system", unread: false },
  { id: "a5", title: "Sync finished", body: "All devices are up to date", time: "Mon", kind: "system", unread: false },
];

export const adminUsers: AdminUser[] = [
  { id: "u1", name: "Tanzeel Naveed", email: "tanzeel@dailyplanner.app", role: "Super Admin", status: "active", joined: "Mar 12, 2026", lastActive: "2 min ago", devices: 3 },
  { id: "u2", name: "Hamza Ali", email: "hamza@dailyplanner.app", role: "Admin", status: "active", joined: "Jan 4, 2026", lastActive: "1 hour ago", devices: 2 },
  { id: "u3", name: "Sara Khan", email: "sara.khan@mail.com", role: "User", status: "active", joined: "Apr 22, 2026", lastActive: "Today", devices: 1 },
  { id: "u4", name: "Omar Farooq", email: "omar.f@mail.com", role: "User", status: "suspended", joined: "Feb 8, 2026", lastActive: "3 weeks ago", devices: 1 },
  { id: "u5", name: "Ayesha Malik", email: "ayesha@mail.com", role: "User", status: "pending", joined: "Dec 6, 2026", lastActive: "Never", devices: 0 },
  { id: "u6", name: "Tanzeel Naveed", email: "tanzeel@dailyplanner.app", role: "Super Admin", status: "active", joined: "Jan 1, 2026", lastActive: "Now", devices: 2 },
  { id: "u7", name: "Daniel Reed", email: "daniel.r@mail.com", role: "User", status: "active", joined: "May 30, 2026", lastActive: "Yesterday", devices: 2 },
];

export const auditLogs: AuditLog[] = [
  { id: "l1", actor: "Tanzeel Naveed", action: "Suspended account", target: "omar.f@mail.com", time: "10 min ago" },
  { id: "l2", actor: "Hamza Ali", action: "Changed role to Admin", target: "hamza@dailyplanner.app", time: "1 hour ago" },
  { id: "l3", actor: "System", action: "Failed login attempts blocked", target: "IP 203.0.113.9", time: "3 hours ago" },
  { id: "l4", actor: "Tanzeel Naveed", action: "Updated system settings", target: "Registration: email verification", time: "Yesterday" },
  { id: "l5", actor: "Hamza Ali", action: "Created account", target: "ayesha@mail.com", time: "Yesterday" },
];

export const weeklyScores = [
  { day: "Mon", score: 72, tasks: 6 },
  { day: "Tue", score: 81, tasks: 8 },
  { day: "Wed", score: 64, tasks: 5 },
  { day: "Thu", score: 88, tasks: 9 },
  { day: "Fri", score: 76, tasks: 7 },
  { day: "Sat", score: 59, tasks: 3 },
  { day: "Sun", score: 84, tasks: 6 },
];

export const timeDistribution = [
  { label: "Deep work", value: 34, color: "#f5b301" },
  { label: "Meetings", value: 22, color: "#f08a24" },
  { label: "Learning", value: 16, color: "#3f9e6a" },
  { label: "Health", value: 14, color: "#4a90d9" },
  { label: "Personal", value: 14, color: "#9b6bd1" },
];

export const monthlyTrend = [48, 55, 52, 61, 66, 63, 70, 74, 71, 78, 82, 80];
