import type { createClient } from "@/utils/supabase/server";

export type Session = {
  id: string;
  task: string;
  project_id: string | null;
  start_time: string;
  duration_ms: number | null;
  rate_cents: number | null;
  timer_group_id?: string | null;
};

export type TaskGroup = {
  latest: Session;
  sessions: Session[];
  total: number;
};

// Keep newest-first order. A legacy entry's own id anchors later sessions.
export function groupSessions(rows: Session[], limit = Infinity) {
  const groups = new Map<string, TaskGroup>();
  for (const row of rows) {
    const key = row.timer_group_id ?? row.id;
    let group = groups.get(key);
    if (!group) {
      if (groups.size >= limit) continue;
      group = { latest: row, sessions: [], total: 0 };
      groups.set(key, group);
    }
    group.sessions.push(row);
    group.total += row.duration_ms ?? 0;
  }
  return [...groups.values()];
}

export async function loadTasks(
  db: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  since?: string,
) {
  const rows: Session[] = [];
  for (let offset = 0; ; ) {
    let query = db.from("time_entries").select("*").is("trash_id", null).eq("user_id", userId);
    if (since) query = query.gte("start_time", since);
    const { data, error } = await query.order("start_time", { ascending: false })
      .order("id").range(offset, offset + 499);
    if (error) throw error;
    rows.push(...data);
    if (!data.length) break;
    offset += data.length;
  }
  return groupSessions(rows, Infinity);
}
