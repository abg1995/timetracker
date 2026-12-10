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
      <header className="mb-8 flex flex-wrap items-start justify-between gap-3 sm:items-center">
        <h1 className="flex min-w-0 basis-full items-start gap-2 text-xl font-bold text-foreground sm:basis-auto sm:flex-1 sm:text-2xl">
          <Hand className="size-6 shrink-0 text-primary" />
          <span className="min-w-0 wrap-anywhere">Hola, {user.email}</span>
        </h1>
        <form action="/auth/signout" method="post" className="shrink-0">
          <button className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm text-foreground transition hover:bg-muted">
            <LogOut className="h-4 w-4" /> Cerrar sesión
          </button>
        </form>
      </header>

      <TimerWrapper projects={projects} entries={entries || []} userId={user.id} />
    </div>
  );
}
