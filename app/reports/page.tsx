"use client";
import RateEditor from "@/components/RateEditor";
import { amount, money, summarize } from "@/lib/billing";
import { useZone } from "@/components/Preferences";
import { reportRange, csvField } from "@/lib/time";
import dynamic from "next/dynamic";
const ExportPDFButton = dynamic(() => import("@/components/ExportPDFButton"), {
  ssr: false,
  loading: () => (
    <span className="inline-flex items-center gap-2 px-4 py-2 text-sm border border-border rounded-md text-muted-foreground">
      Cargando PDF...
    </span>
  ),
});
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
  rate_cents: number | null;
  id: string;
  task: string;
  start_time: string;
  duration_ms: number;
  project_id: string | null;
  projects: Project | null;
};

type FilterType = "today" | "week" | "month" | "year" | "custom";

export default function ReportsPage() {
  const zone = useZone();
  const [english, setEnglish] = useState(false);
  useEffect(() => {
    try { setEnglish(localStorage.getItem("tracker.pdfLanguage") === "en"); } catch {}
  }, []);
  const locale = english ? "en-GB" : "es-ES";
  const exportName = english ? "report-en" : "informe-es";
  const [entries, setEntries] = useState<Entry[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [filter, setFilter] = useState<FilterType>("week");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const supabase = createClient();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesión caducada");
      const rows: Entry[] = [];
      while (!cancelled) {
        const { data, error } = await supabase.from("time_entries")
          .select("id,rate_cents,task,start_time,duration_ms,project_id,projects(id,name,color)").is("trash_id", null)
          .eq("user_id", user.id)
          .order("start_time", { ascending: false }).order("id")
          .range(rows.length, rows.length + 499)
          .overrideTypes<Entry[], { merge: false }>();
        if (error) throw error;
        if (!data.length) break;
        rows.push(...data);
      }
      if (!cancelled) {
        setEntries(rows);
        setStatus("ok");
      }
    }
    load().catch(() => { if (!cancelled) setStatus("error"); });
    return () => { cancelled = true; };
  }, [supabase]);

  const range = useMemo(() => reportRange(filter, customFrom, customTo, new Date(), zone),
    [filter, customFrom, customTo, zone]);
  const filteredEntries = useMemo(() => range ? entries.filter(entry => {
    const t = Date.parse(entry.start_time);
    return t >= range.from.getTime() && t <= range.to.getTime();
  }) : [], [entries, range]);
  const dateFromLabel = range?.from.toLocaleDateString(locale, { timeZone: zone, day:"numeric", month:"short", year:"numeric" }) ?? "";
  const dateToLabel = range?.to.toLocaleDateString(locale, { timeZone: zone, day:"numeric", month:"short", year:"numeric" }) ?? "";

  const totalMs = filteredEntries.reduce(
    (acc, e) => acc + (e.duration_ms || 0),
    0,
  );
  const summary = summarize(filteredEntries);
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
    const headers = english ? ["Task", "Project", "Start", "Duration (h)", "Billable", "EUR/h", "Amount (EUR)"]
      : ["Tarea", "Proyecto", "Inicio", "Duración (h)", "Facturable", "EUR/h", "Importe (EUR)"];
    const rows = filteredEntries.map((e) => [
      e.task,
      e.projects?.name || (english ? "No project" : "Sin proyecto"),
      new Date(e.start_time).toLocaleString(locale, { timeZone: zone }),
      (e.duration_ms / 3600000).toFixed(2),
      e.rate_cents ? (english ? "Yes" : "Sí") : "No",
      e.rate_cents ? (e.rate_cents / 100).toFixed(2) : "",
      (amount(e) / 100).toFixed(2),
    ]);
    const csv = [headers, ...rows].map((r) => r.map(csvField).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (status === "loading") return <p role="status">Cargando informe…</p>;
  if (status === "error") return <p role="alert">Error al cargar el informe. Recarga la página para volver a intentarlo.</p>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 justify-between items-center">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="h-8 w-8 text-primary" /> Reports
        </h1>
        <label className="flex items-center gap-2 text-sm">
          Idioma del informe
          <select className="min-h-11 rounded-lg border bg-background px-3 text-foreground"
            value={english ? "en" : "es"} onChange={e => {
              setEnglish(e.target.value === "en");
              try { localStorage.setItem("tracker.pdfLanguage", e.target.value); } catch {}
            }}>
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </label>
        {range && <>
        <Button onClick={exportCSV} variant="outline" className="gap-2">
          <Download className="h-4 w-4" /> Exportar CSV
        </Button>
        <ExportPDFButton
          key={exportName+"-"+dateFromLabel+"-"+dateToLabel}
          english={english}
          entries={filteredEntries}
          dateFrom={dateFromLabel}
          dateTo={dateToLabel}
          fileName={`${exportName}-${filter}.pdf`}
        />
        </>}
      </div>
      {!range && <p role="alert">Selecciona las dos fechas en orden cronológico.</p>}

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

      {range && <Card className="financial">
        <CardHeader><CardTitle>Resumen económico</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-3">
            {[["Facturable", formatHours(summary.billed)], ["No facturable", formatHours(summary.free)],
              ["Importe estimado", money(summary.cents)]].map(([title, value]) =>
              <div key={title}><dt className="text-sm text-muted-foreground">{title}</dt>
                <dd className="text-xl font-semibold tabular-nums break-words">{value}</dd></div>)}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Solo registros finalizados. Edita la tarifa bajo cada tarea en el detalle.</p>
        </CardContent>
      </Card>}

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
                    <RateEditor table="time_entries" id={e.id} label={e.task} rate={e.rate_cents}
                      saved={rate_cents => setEntries(rows => rows.map(row => row.id === e.id ? {...row, rate_cents} : row))} />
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
                    {new Date(e.start_time).toLocaleString("es-ES", { timeZone: zone,
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-primary font-bold">
                    {formatHours(e.duration_ms)}
                    <div className="financial text-sm text-foreground">{money(amount(e))}</div>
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
