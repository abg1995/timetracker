"use client";
import { PDFDownloadLink } from "@react-pdf/renderer";
import ReportPDF from "@/components/ReportPDF";
import { FileDown } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Download, BarChart3, PieChart, Calendar } from "lucide-react";

type Project = { id: string; name: string; color: string };
type Entry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number;
  project_id: string | null;
  projects: Project | null;
};

type FilterType = "today" | "week" | "month" | "year" | "custom";

export default function ReportsPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [filter, setFilter] = useState<FilterType>("week");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const supabase = createClient();

  useEffect(() => {
    const fetchData = async () => {
      const { data: projects } = await supabase
        .from("projects")
        .select("id, name, color")
        .eq("user_id", (await supabase.auth.getUser()).data.user?.id);
      setProjects(projects || []);

      const { data: entries } = await supabase
        .from("time_entries")
        .select("*, projects(id, name, color)")
        .eq("user_id", (await supabase.auth.getUser()).data.user?.id)
        .order("start_time", { ascending: false });
      setEntries(entries || []);
    };
    fetchData();
  }, []);

  const filteredEntries = useMemo(() => {
    const now = new Date();
    let from = new Date();
    let to = new Date();

    if (filter === "today") {
      from.setHours(0, 0, 0, 0);
      to.setHours(23, 59, 59, 999);
    } else if (filter === "week") {
      const day = now.getDay() || 7;
      from.setDate(now.getDate() - day + 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "month") {
      from.setDate(1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "year") {
      from.setMonth(0, 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "custom" && customFrom && customTo) {
      from = new Date(customFrom);
      to = new Date(customTo);
      to.setHours(23, 59, 59, 999);
    }

    return entries.filter((e) => {
      const t = new Date(e.start_time).getTime();
      return t >= from.getTime() && t <= to.getTime();
    });
  }, [entries, filter, customFrom, customTo]);

  // Calcular fechas del rango para el PDF
  const { dateFromLabel, dateToLabel } = useMemo(() => {
    const now = new Date();
    let from = new Date();
    let to = new Date();

    if (filter === "today") {
      from.setHours(0, 0, 0, 0);
      to.setHours(23, 59, 59, 999);
    } else if (filter === "week") {
      const day = now.getDay() || 7;
      from.setDate(now.getDate() - day + 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "month") {
      from.setDate(1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "year") {
      from.setMonth(0, 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "custom" && customFrom && customTo) {
      from = new Date(customFrom);
      to = new Date(customTo);
      to.setHours(23, 59, 59, 999);
    }

    const formatDate = (d: Date) =>
      d.toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

    return {
      dateFromLabel: formatDate(from),
      dateToLabel: formatDate(to),
    };
  }, [filter, customFrom, customTo]);

  // Calcular fechas del rango para el PDF
  const { dateFromLabel, dateToLabel } = useMemo(() => {
    const now = new Date();
    let from = new Date();
    let to = new Date();

    if (filter === "today") {
      from.setHours(0, 0, 0, 0);
      to.setHours(23, 59, 59, 999);
    } else if (filter === "week") {
      const day = now.getDay() || 7;
      from.setDate(now.getDate() - day + 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "month") {
      from.setDate(1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "year") {
      from.setMonth(0, 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "custom" && customFrom && customTo) {
      from = new Date(customFrom);
      to = new Date(customTo);
      to.setHours(23, 59, 59, 999);
    }

    const formatDate = (d: Date) =>
      d.toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

    return {
      dateFromLabel: formatDate(from),
      dateToLabel: formatDate(to),
    };
  }, [filter, customFrom, customTo]);

  //////
  // Calcular fechas del rango para el PDF
  const { dateFromLabel, dateToLabel } = useMemo(() => {
    const now = new Date();
    let from = new Date();
    let to = new Date();

    if (filter === "today") {
      from.setHours(0, 0, 0, 0);
      to.setHours(23, 59, 59, 999);
    } else if (filter === "week") {
      const day = now.getDay() || 7;
      from.setDate(now.getDate() - day + 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "month") {
      from.setDate(1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "year") {
      from.setMonth(0, 1);
      from.setHours(0, 0, 0, 0);
    } else if (filter === "custom" && customFrom && customTo) {
      from = new Date(customFrom);
      to = new Date(customTo);
      to.setHours(23, 59, 59, 999);
    }

    const formatDate = (d: Date) =>
      d.toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

    return {
      dateFromLabel: formatDate(from),
      dateToLabel: formatDate(to),
    };
  }, [filter, customFrom, customTo]);

  const totalMs = filteredEntries.reduce(
    (acc, e) => acc + (e.duration_ms || 0),
    0,
  );
  const totalHours = (totalMs / 3600000).toFixed(2);

  // Agrupar por proyecto
  const byProject = useMemo(() => {
    const map = new Map<string, number>();
    filteredEntries.forEach((e) => {
      const key = e.projects?.name || "Sin proyecto";
      map.set(key, (map.get(key) || 0) + (e.duration_ms || 0));
    });
    return Array.from(map.entries())
      .map(([name, ms]) => ({ name, ms, percent: (ms / totalMs) * 100 }))
      .sort((a, b) => b.ms - a.ms);
  }, [filteredEntries, totalMs]);

  // Top 5 tareas
  const topTasks = useMemo(() => {
    const map = new Map<string, number>();
    filteredEntries.forEach((e) => {
      map.set(e.task, (map.get(e.task) || 0) + (e.duration_ms || 0));
    });
    return Array.from(map.entries())
      .map(([task, ms]) => ({ task, ms }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 5);
  }, [filteredEntries]);

  const formatHours = (ms: number) =>
    (ms / 3600000).toFixed(2).replace(".", ",") + "h";

  const exportCSV = () => {
    const headers = ["Task", "Project", "Start", "Duration (h)"];
    const rows = filteredEntries.map((e) => [
      e.task,
      e.projects?.name || "Sin proyecto",
      new Date(e.start_time).toLocaleString("es-ES"),
      (e.duration_ms / 3600000).toFixed(2),
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${filter}-${Date.now()}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="h-8 w-8 text-primary" /> Reports
        </h1>
        <Button onClick={exportCSV} variant="outline" className="gap-2">
          <Download className="h-4 w-4" /> Exportar CSV
        </Button>
        <PDFDownloadLink
          document={
            <ReportPDF
              entries={filteredEntries}
              dateFrom={dateFromLabel}
              dateTo={dateToLabel}
            />
          }
          fileName={`report-${filter}.pdf`}
        >
          {({ loading }) => (
            <Button variant="outline" className="gap-2" disabled={loading}>
              <FileDown className="h-4 w-4" />
              {loading ? "Generando..." : "Exportar PDF"}
            </Button>
          )}
        </PDFDownloadLink>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="min-w-[150px]">
              <label className="block text-xs text-muted-foreground mb-1">
                Periodo
              </label>
              <Select
                value={filter}
                onValueChange={(v) => setFilter(v as FilterType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Hoy</SelectItem>
                  <SelectItem value="week">Esta semana</SelectItem>
                  <SelectItem value="month">Este mes</SelectItem>
                  <SelectItem value="year">Este año</SelectItem>
                  <SelectItem value="custom">Personalizado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {filter === "custom" && (
              <>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Desde
                  </label>
                  <Input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Hasta
                  </label>
                  <Input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                  />
                </div>
              </>
            )}
            <div className="ml-auto text-right">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-2xl font-bold text-primary">{totalHours}h</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Gráficas simplificadas (barras por proyecto) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-foreground flex items-center gap-2">
              <PieChart className="h-5 w-5" /> Por Proyecto
            </CardTitle>
          </CardHeader>
          <CardContent>
            {byProject.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                Sin datos
              </p>
            ) : (
              <div className="space-y-3">
                {byProject.map((p) => (
                  <div key={p.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-foreground">{p.name}</span>
                      <span className="text-muted-foreground">
                        {formatHours(p.ms)} ({p.percent.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${p.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-foreground flex items-center gap-2">
              <BarChart3 className="h-5 w-5" /> Top 5 Tareas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topTasks.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                Sin datos
              </p>
            ) : (
              <ul className="space-y-2">
                {topTasks.map((t, i) => (
                  <li
                    key={t.task}
                    className="flex justify-between items-center py-1 border-b border-border last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground font-mono text-sm w-6">
                        {i + 1}.
                      </span>
                      <span className="text-foreground">{t.task}</span>
                    </div>
                    <span className="font-mono text-primary font-bold">
                      {formatHours(t.ms)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabla completa */}
      <Card>
        <CardHeader>
          <CardTitle className="text-foreground flex items-center gap-2">
            <Calendar className="h-5 w-5" /> Todos los registros (
            {filteredEntries.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tarea</TableHead>
                <TableHead>Proyecto</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Duración</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEntries.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium text-foreground">
                    {e.task}
                  </TableCell>
                  <TableCell className="text-foreground">
                    <div className="flex items-center gap-2">
                      {e.projects && (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: e.projects.color }}
                        />
                      )}
                      {e.projects?.name || "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-foreground">
                    {new Date(e.start_time).toLocaleString("es-ES", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-primary font-bold">
                    {formatHours(e.duration_ms)}
                  </TableCell>
                </TableRow>
              ))}
              {filteredEntries.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No hay registros en este periodo
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
