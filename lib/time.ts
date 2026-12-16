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
  start: string, end: string, now = new Date()) {
  const from = new Date(now);
  const to = new Date(now);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  if (filter === "week") from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  if (filter === "month") from.setDate(1);
  if (filter === "year") from.setMonth(0, 1);
  if (filter === "custom") {
    const a = new Date(start + "T00:00:00");
    const b = new Date(end + "T23:59:59.999");
    if (!(a <= b)) return null;
    return {from: a, to: b};
  }
  return {from, to};
}

export function csvField(value: string) {
  return '"' + value.replace(/"/g, '""') + '"';
}
