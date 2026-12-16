import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Calendar from "@/components/Calendar";

export default async function CalendarPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Rango amplio: 3 meses atrás hasta 1 mes adelante
  const from = new Date();
  from.setMonth(from.getMonth() - 3);
  const to = new Date();
  to.setMonth(to.getMonth() + 1);

  const [{ data: entries }, { data: projects }] = await Promise.all([
    supabase
      .from("time_entries")
      .select("*, projects(name, color, clients(name))").is("trash_id", null)
      .eq("user_id", user.id)
      .gte("start_time", from.toISOString())
      .lte("start_time", to.toISOString())
      .order("start_time", { ascending: true }),
    supabase.from("projects").select("*, clients(name)").is("trash_id", null).eq("user_id", user.id),
  ]);

  return (
    <div>
      <Calendar
        initialEntries={(entries || []) as any}
        projects={(projects || []) as any}
      />
    </div>
  );
}
