import type { TaskGroup } from "./timerGroups";

export function searchTasks(entries: TaskGroup[], projects: {id:string;name:string;clients?:{name:string}|null}[],
  text: string, project: string, from: string, to: string, zone: string) {
  const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = normalize(text.trim()).split(/\s+/);
  const names = new Map(projects.map(p => [p.id, p.name + " " + (p.clients?.name ?? "")]));
  const date = new Intl.DateTimeFormat("sv-SE", {timeZone: zone, year:"numeric",month:"2-digit",day:"2-digit"});
  return entries.filter(group => group.sessions.some(s => {
    if (project && (s.project_id ?? "none") !== project) return false;
    if (from || to) {
      const day = date.format(Date.parse(s.start_time));
      if ((from && day < from) || (to && day > to)) return false;
    }
    const value = normalize(s.task + " " + (names.get(s.project_id ?? "") ?? ""));
    return words.every(word => value.includes(word));
  }));
}

export function periodTotal(saved: number, start: number, end: number, now: number, timer: {
  pending_days: Record<string, {ms: number; first: string}>;
  running_since: string | null;
} | null) {
  if (!timer) return saved;
  let ms = saved;
  for (const piece of Object.values(timer.pending_days ?? {})) {
    const at = Date.parse(piece.first);
    if (at >= start && at < end) ms += piece.ms;
  }
  if (timer.running_since) ms += Math.max(0, Math.min(now,end) - Math.max(start,Date.parse(timer.running_since)));
  return ms;
}
