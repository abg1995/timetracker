"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Timer, PieChart as PieIcon, Flame } from "lucide-react";

type Entry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number | null;
  projects: { name: string; color: string } | null;
};

const formatMs = (ms: number) => {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
};

const formatHourTick = (hours: number) => `${hours}h`;

export function DailyChart({ entries }: { entries: Entry[] }) {
  const byDay: Record<string, number> = {};
  entries.forEach((e) => {
    const day = new Date(e.start_time).toLocaleDateString("es-ES", {
      weekday: "short",
      day: "2-digit",
      month: "short",
    });
    byDay[day] = (byDay[day] || 0) + (e.duration_ms || 0);
  });
  const data = Object.entries(byDay).map(([name, ms]) => ({
    name,
    horas: +(ms / 3600000).toFixed(2),
  }));

  return (
    <div className="bg-card p-6 rounded-xl shadow-sm border border-border">
      <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
        <Timer className="h-5 w-5 text-primary" /> Tiempo por día
      </h3>
      {data.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">Sin datos</p>
      ) : (
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={data}>
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tickFormatter={formatHourTick} tick={{ fontSize: 12 }} />
            <Tooltip
              formatter={(value) => (typeof value === "number" ? `${value.toFixed(2)}h` : value)}
            />
            <Bar dataKey="horas" fill="#d4c9a8" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

export function ProjectDonut({ entries }: { entries: Entry[] }) {
  const byProject: Record<string, { ms: number; color: string }> = {};
  entries.forEach((e) => {
    const name = e.projects?.name || "Sin proyecto";
    const color = e.projects?.color || "#9ca3af";
    if (!byProject[name]) byProject[name] = { ms: 0, color };
    byProject[name].ms += e.duration_ms || 0;
  });
  const data = Object.entries(byProject).map(([name, v]) => ({
    name,
    value: +(v.ms / 3600000).toFixed(2),
    color: v.color,
  }));
  const total = data.reduce((a, b) => a + b.value, 0);

  return (
    <div className="bg-card p-6 rounded-xl shadow-sm border border-border">
      <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
        <PieIcon className="h-5 w-5 text-primary" /> Distribución por proyecto
      </h3>
      {data.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">Sin datos</p>
      ) : (
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={data}
              innerRadius={60}
              outerRadius={100}
              dataKey="value"
              nameKey="name"
              label={({ name, value }) => `${name}: ${value}h`}
            >
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Legend />
            <Tooltip formatter={(value) => (typeof value === "number" ? `${value}h` : value)} />
          </PieChart>
        </ResponsiveContainer>
      )}
      <div className="text-center mt-2 text-2xl font-bold text-foreground">
        Total: {formatMs(total * 3600000)}
      </div>
    </div>
  );
}

export function TopTasks({ entries }: { entries: Entry[] }) {
  const byTask: Record<string, number> = {};
  entries.forEach((e) => {
    byTask[e.task] = (byTask[e.task] || 0) + (e.duration_ms || 0);
  });
  const sorted = Object.entries(byTask)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, ms]) => ({ name, ms }));
  const max = sorted[0]?.ms || 1;

  return (
    <div className="bg-card p-6 rounded-xl shadow-sm border border-border">
      <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center gap-2">
        <Flame className="h-5 w-5 text-primary" /> Top 5 tareas
      </h3>
      {sorted.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">Sin datos</p>
      ) : (
        <div className="space-y-3">
          {sorted.map((t, i) => {
            const pct = (t.ms / max) * 100;
            return (
              <div key={i}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-foreground truncate">
                    {t.name}
                  </span>
                  <span className="font-mono text-muted-foreground">
                    {formatMs(t.ms)}
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
