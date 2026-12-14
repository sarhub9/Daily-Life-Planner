export function addDays(base: Date, n: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function startOfWeek(d: Date) {
  const x = startOfDay(d);
  const day = (x.getDay() + 6) % 7; // Monday first
  x.setDate(x.getDate() - day);
  return x;
}

export const fmtDay = (d: Date) =>
  d.toLocaleDateString("en-US", { weekday: "short" });

export const fmtLong = (d: Date) =>
  d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

export const fmtShort = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function fmtHour(h: number) {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  const ap = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${ap}`;
}

export function dueLabel(offset: number) {
  if (offset < 0) return offset === -1 ? "Yesterday" : `${-offset}d overdue`;
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  return fmtShort(addDays(new Date(), offset));
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/** Server computes hour/day in its own timezone (UTC on Vercel). Re-derive in the device timezone. */
export function localEvent<T extends { startAt?: string; endAt?: string; start: number; end: number; dayOffset: number }>(e: T): T {
  if (!e.startAt || !e.endAt) return e;
  const s = new Date(e.startAt);
  const en = new Date(e.endAt);
  if (isNaN(s.getTime()) || isNaN(en.getTime())) return e;
  const dayOffset = Math.round((startOfDay(s).getTime() - startOfDay(new Date()).getTime()) / 86400000);
  const start = s.getHours() + s.getMinutes() / 60;
  let end = en.getHours() + en.getMinutes() / 60;
  if (startOfDay(en).getTime() > startOfDay(s).getTime()) end = 24;
  if (end <= start) end = start + 0.5;
  return { ...e, dayOffset, start, end };
}

export function localTask<T extends { dueDate?: string | null; dueOffset: number }>(t: T): T {
  if (!t.dueDate) return t;
  const d = new Date(t.dueDate);
  if (isNaN(d.getTime())) return t;
  return { ...t, dueOffset: Math.round((startOfDay(d).getTime() - startOfDay(new Date()).getTime()) / 86400000) };
}
