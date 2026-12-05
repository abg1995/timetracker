import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import TimerWrapper from "@/components/TimerWrapper";
import { getProjects } from "./actions";
import { LogOut, Hand } from "lucide-react";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [projects, { data: entries }] = await Promise.all([
    getProjects(),
    supabase
      .from("time_entries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <div>
      <header className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Hand className="h-6 w-6 text-primary" /> Hola, {user.email}
        </h1>
        <form action="/auth/signout" method="post">
          <button className="text-sm text-muted-foreground hover:text-destructive flex items-center gap-2 transition">
            <LogOut className="h-4 w-4" /> Cerrar sesión
          </button>
        </form>
      </header>

      <TimerWrapper projects={projects} entries={entries || []} />
    </div>
  );
}
