/** Calendar date YYYY-MM-DD in an IANA timezone. */
export function calendarDateKey(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

function parseDateKey(key: string): { y: number; m: number; d: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { y, m, d };
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const { y, m, d } = parseDateKey(dateKey);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/** Days from today (in timeZone) to the calendar day of instant. */
export function dayOffsetFromInstant(instant: Date, timeZone: string, now: Date = new Date()): number {
  const target = calendarDateKey(instant, timeZone);
  const today = calendarDateKey(now, timeZone);
  const a = parseDateKey(today);
  const b = parseDateKey(target);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

export function hourDecimalInTimeZone(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(instant);
  let hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  if (hour === 24) hour = 0;
  return hour + minute / 60;
}

/** UTC instant for a wall-clock time on a calendar day in the given IANA zone. */
export function localDateTimeInZoneToUtc(
  dateKey: string,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const { y, m, d } = parseDateKey(dateKey);
  let utc = Date.UTC(y, m - 1, d, hour, minute);

  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    }).formatToParts(new Date(utc));

    const py = Number(parts.find((p) => p.type === "year")?.value);
    const pm = Number(parts.find((p) => p.type === "month")?.value);
    const pd = Number(parts.find((p) => p.type === "day")?.value);
    let ph = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const pmin = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    if (ph === 24) ph = 0;

    if (py === y && pm === m && pd === d && ph === hour && pmin === minute) {
      return new Date(utc);
    }

    const dayDiff =
      (Date.UTC(y, m - 1, d) - Date.UTC(py, pm - 1, pd)) / 86_400_000;
    const minuteDiff = dayDiff * 1440 + (hour - ph) * 60 + (minute - pmin);
    utc += minuteDiff * 60_000;
  }

  return new Date(utc);
}

export function resolveTimeZone(timezone: string | null | undefined): string {
  if (!timezone?.trim()) return "UTC";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return timezone;
  } catch {
    return "UTC";
  }
}

/** Wall-clock local time on (today + dayOffset) in the user's timezone. */
export function dateFromOffsetAndHour(
  dayOffset: number,
  decimalHour: number,
  timeZone: string,
  now: Date = new Date(),
): Date {
  const tz = resolveTimeZone(timeZone);
  const todayKey = calendarDateKey(now, tz);
  const targetKey = addDaysToDateKey(todayKey, dayOffset);
  const hh = Math.floor(decimalHour);
  const mm = Math.round((decimalHour - hh) * 60);
  return localDateTimeInZoneToUtc(targetKey, hh, mm, tz);
}