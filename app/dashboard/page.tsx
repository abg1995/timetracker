import { loadTasks } from "@/lib/timerGroups";
import { getProjects } from "../actions";
import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, Activity, TrendingUp, ArrowRight } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [tasks, projects] = await Promise.all([
    loadTasks(supabase, user.id, sevenDaysAgo.toISOString()),
    getProjects(),
  ]);
  const recentEntries = tasks.slice(0, 5).map(({ latest, total }) => ({
    ...latest,
    duration_ms: total,
    projects: projects.find((project) => project.id === latest.project_id),
  }));
  const totalMs = tasks.reduce((sum, task) => sum + task.total, 0);
  const totalHours = (totalMs / 3600000).toFixed(2);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
          <TrendingUp className="h-8 w-8 text-primary" /> Dashboard
        </h1>
        <p className="text-muted-foreground mt-1">
          Resumen de tu última semana
        </p>
      </header>

      {/* Tarjetas de resumen */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="h-4 w-4" /> Horas en los últimos 7 días
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-primary">{totalHours}h</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Activity className="h-4 w-4" /> Tareas con actividad
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-secondary-foreground">
              {tasks.length}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-primary/5 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Reportes detallados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/reports"
              className="inline-flex items-center gap-2 text-primary hover:text-primary/80 font-medium"
            >
              Ver gráficas y exportar <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Tareas recientes */}
      <Card>
        <CardHeader>
          <CardTitle className="text-foreground">Tareas recientes</CardTitle>
        </CardHeader>
        <CardContent>
          {recentEntries && recentEntries.length > 0 ? (
            <ul className="space-y-3">
              {recentEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex justify-between items-center py-2 border-b border-border last:border-0"
                >
                  <div className="flex items-center gap-3">
                    {entry.projects && (
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: entry.projects.color }}
                      />
                    )}
                    <div>
                      <p className="font-medium text-foreground">
                        {entry.task}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {entry.projects?.name || "Sin proyecto"}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-primary font-bold">
                    {Math.floor((entry.duration_ms || 0) / 3600000)
                      .toString()
                      .padStart(2, "0")}
                    :
                    {Math.floor(((entry.duration_ms || 0) % 3600000) / 60000)
                      .toString()
                      .padStart(2, "0")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No hay registros en los últimos 7 días.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
