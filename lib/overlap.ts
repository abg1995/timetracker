import { createClient } from "@/utils/supabase/client";

export async function confirmOverlap(start: string, ms: number, exclude?: string) {
  const db = createClient();
  const from = Date.parse(start);
  const until = from + ms;
  let query = db.from("time_entries").select("task").is("trash_id", null)
    .lt("start_time", new Date(until).toISOString()).gt("end_time", start);
  if (exclude) query = query.neq("id", exclude);
  const [entries, active] = await Promise.all([query.limit(1), db.rpc("get_active_timer")]);
  if (entries.error || active.error) {
    return window.confirm("No se han podido comprobar solapamientos. ¿Guardar igualmente?");
  }
  const t = active.data?.timer;
  const days: {first:string; last:string}[] = Object.values(t?.pending_days ?? {});
  const hit = days.some(d => Date.parse(d.first) < until && Date.parse(d.last) > from)
    || (t?.running_since && Date.parse(t.running_since) < until && Date.parse(active.data.server_now) > from);
  if (!entries.data?.length && !hit) return true;
  const task = entries.data?.[0]?.task || t?.task || "otro registro";
  return window.confirm("Posible solapamiento con «" + task + "». El intervalo puede incluir pausas. ¿Guardar igualmente?");
}
