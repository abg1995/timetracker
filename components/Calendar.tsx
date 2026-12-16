"use client";
import { useZone } from "@/components/Preferences";
import { TZDate } from "@date-fns/tz";

import { useState, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import EditEntryModal from "./EditEntryModal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
} from "lucide-react";

type Project = {
  id: string;
  name: string;
  color: string;
  clients?: { name: string } | null;
};
type Entry = {
  id: string;
  task: string;
  start_time: string;
  end_time: string;
  duration_ms: number | null;
  project_id: string | null;
  projects: Project | null;
};

const START_HOUR = 0;
const END_HOUR = 24;
const HOUR_HEIGHT = 50;

export default function Calendar({
  initialEntries,
  projects,
}: {
  initialEntries: Entry[];
  projects: Project[];
}) {
  const zone = useZone();
  const [weekOffset, setWeekOffset] = useState(0);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const router = useRouter();

  const weekDays = useMemo(() => {
    const today = new TZDate(Date.now(), zone);
    const dayOfWeek = today.getDay() || 7;
    const monday = new TZDate(today.getTime(), zone);
    monday.setDate(today.getDate() - dayOfWeek + 1 + weekOffset * 7);
    monday.setHours(0, 0, 0, 0);

    return Array.from({ length: 7 }, (_, i) => {
      const d = new TZDate(monday.getTime(), zone);
      d.setDate(monday.getDate() + i);
      return d;
    });
  }, [weekOffset, zone]);

  const weekEntries = useMemo(() => {
    const weekStart = weekDays[0].getTime();
    const next = new TZDate(weekDays[6].getTime(), zone);
    const weekEnd = next.setDate(next.getDate() + 1);
    return initialEntries.filter((e) => {
      const t = new Date(e.start_time).getTime();
      return t >= weekStart && t < weekEnd;
    });
  }, [initialEntries, weekDays, zone]);

  const entriesByDay = useMemo(() => {
    const groups: Entry[][] = [[], [], [], [], [], [], []];
    weekEntries.forEach((e) => {
      const d = new TZDate(e.start_time, zone);
      const idx = weekDays.findIndex(
        (wd) =>
          wd.getFullYear() === d.getFullYear() &&
          wd.getMonth() === d.getMonth() &&
          wd.getDate() === d.getDate(),
      );
      if (idx >= 0) groups[idx].push(e);
    });
    groups.forEach((g) =>
      g.sort(
        (a, b) =>
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
      ),
    );
    return groups;
  }, [weekEntries, weekDays, zone]);

  const getBlockStyle = (entry: Entry) => {
    const start = new TZDate(entry.start_time, zone);
    const end = new TZDate(entry.end_time, zone);
    const startHour = start.getHours() + start.getMinutes() / 60;
    const endHour = start.getDate() !== end.getDate() ? 24 : end.getHours() + end.getMinutes() / 60;
    const top = Math.max(0, (startHour - START_HOUR) * HOUR_HEIGHT);
    const height = Math.max(20, (endHour - startHour) * HOUR_HEIGHT);
    return { top: `${top}px`, height: `${height}px` };
  };

  const formatHour = (h: number) => `${h.toString().padStart(2, "0")}:00`;
  const hours = Array.from(
    { length: END_HOUR - START_HOUR },
    (_, i) => START_HOUR + i,
  );

  const dayTotals = entriesByDay.map((group) =>
    group.reduce((acc, e) => acc + (e.duration_ms || 0), 0),
  );

  const formatTotal = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
  };

  const weekLabel = `${weekDays[0].toLocaleDateString("es-ES", { day: "numeric", month: "short" })} - ${weekDays[6].toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
          <CalendarIcon className="h-8 w-8" /> Calendar
        </h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setWeekOffset((w) => w - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => setWeekOffset(0)}>
            Today
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setWeekOffset((w) => w + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="min-w-0 overflow-x-auto overscroll-x-contain p-0" tabIndex={0} role="region" aria-label="Calendario semanal">
          {/* Cabecera de días */}
          <div className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))] min-w-[40rem] border-b border-border bg-muted">
            <div className="p-2"></div>
            {weekDays.map((day, i) => (
              <div key={i} className="p-3 text-center border-l border-border">
                <p className="text-xs uppercase text-muted-foreground font-medium">
                  {day.toLocaleDateString("es-ES", { weekday: "short" })}
                </p>
                <p className="text-lg font-bold text-foreground">
                  {day.getDate()}
                </p>
                <p className="text-xs font-mono text-primary mt-1">
                  {formatTotal(dayTotals[i])}
                </p>
              </div>
            ))}
          </div>

          {/* Timeline */}
          <div className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))] min-w-[40rem] relative">
            {/* Columna de horas */}
            <div className="border-r border-border bg-muted/50">
              {hours.map((h) => (
                <div
                  key={h}
                  style={{ height: `${HOUR_HEIGHT}px` }}
                  className="text-xs text-muted-foreground text-right pr-2 pt-1 font-mono"
                >
                  {formatHour(h)}
                </div>
              ))}
            </div>

            {/* Columnas de días */}
            {weekDays.map((day, dayIdx) => (
              <div
                key={dayIdx}
                className="relative border-l border-border"
                style={{ height: `${hours.length * HOUR_HEIGHT}px` }}
              >
                {hours.map((h) => (
                  <div
                    key={h}
                    style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT}px` }}
                    className="absolute left-0 right-0 border-t border-border/50"
                  />
                ))}

                {entriesByDay[dayIdx].map((entry) => {
                  const style = getBlockStyle(entry);
                  const color = entry.projects?.color || "#9ca3af";
                  return (
                    <div
                      key={entry.id}
                      onClick={() => setEditingEntry(entry)}
                      style={{
                        top: style.top,
                        height: style.height,
                        backgroundColor: color + "33",
                        borderLeft: `4px solid ${color}`,
                      }}
                      className="absolute left-1 right-1 rounded-md p-2 cursor-pointer hover:opacity-80 transition overflow-hidden"
                    >
                      <p className="text-xs font-semibold text-foreground truncate">
                        {entry.task}
                      </p>
                      {entry.projects && (
                        <p className="text-[10px] text-muted-foreground truncate">
                          {entry.projects.name}
                          {entry.projects.clients?.name
                            ? ` • ${entry.projects.clients.name}`
                            : ""}
                        </p>
                      )}
                      <p className="text-[10px] font-mono text-foreground mt-1">
                        {formatTotal(entry.duration_ms || 0)}
                      </p>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground text-center">
        Week of {weekLabel} • Click on a block to edit
      </p>

      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          projects={projects}
          onClose={() => {
            setEditingEntry(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
