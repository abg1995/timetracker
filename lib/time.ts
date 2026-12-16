import { TZDate } from "@date-fns/tz";

export function wallTime(value: string, zone: string) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!parts) return null;
  const [, y, m, d, h, min] = parts.map(Number);
  const date = new TZDate(y, m - 1, d, h, min, zone);
  // Reject nonexistent local times, including spring DST gaps.
  if (date.toISOString().slice(0, 16) !== value) return null;
  return new Date(date.getTime());
}

export function localDay(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function parseDuration(input: string) {
  if (!/^\d{1,6}:[0-5]\d:[0-5]\d$/.test(input.trim())) return null;
  const [h, m, s] = input.split(":").map(Number);
  return (h * 3600 + m * 60 + s) * 1000 || null;
}

export function reportRange(filter: "today" | "week" | "month" | "year" | "custom",
  start: string, end: string, now = new Date(), zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC") {
  const from = new TZDate(now.getTime(), zone);
  const to = new TZDate(now.getTime(), zone);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  if (filter === "week") from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  if (filter === "month") from.setDate(1);
  if (filter === "year") from.setMonth(0, 1);
  if (filter === "custom") {
    const first = wallTime(start + "T12:00", zone);
    const last = wallTime(end + "T12:00", zone);
    if (!first || !last) return null;
    const a = new TZDate(first.getTime(), zone);
    const b = new TZDate(last.getTime(), zone);
    a.setHours(0, 0, 0, 0);
    b.setHours(23, 59, 59, 999);
    if (!(a <= b)) return null;
    return {from: new Date(a.getTime()), to: new Date(b.getTime())};
  }
  return {from: new Date(from.getTime()), to: new Date(to.getTime())};
}

export function csvField(value: string) {
  return '"' + value.replace(/"/g, '""') + '"';
}
