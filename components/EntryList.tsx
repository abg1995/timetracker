"use client";
import {summarize,money} from "@/lib/billing";
import { useZone } from "@/components/Preferences";

import { useState } from "react";
import { changeTrash, deleteTimeEntry } from "@/app/actions";
import { useRouter } from "next/navigation";
import EditEntryModal from "./EditEntryModal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Play, Trash2, Clock } from "lucide-react";

type Project = { id: string; name: string; color: string };
import type { Session as Entry, TaskGroup } from "@/lib/timerGroups";

export default function EntryList({
  entries,
  projects,
  onPlay,
}: {
  entries: TaskGroup[];
  projects: Project[];
  onPlay: (entry: Entry) => void;
}) {
  const zone = useZone();
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const router = useRouter();

  const formatDuration = (ms: number | null) => {
    if (!ms) return "00:00:00";
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  if (!entries || entries.length === 0) {
    return (
      <Card className="p-8 text-center">
        <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
        <p className="text-muted-foreground">Aún no has registrado tiempo.</p>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-2">
        {entries.map(({ latest: entry, sessions, total }) => {
          const earned = summarize(sessions);
          const days = new Map<string, Entry[]>();
          for (const row of sessions) {
            const date = new Date(row.start_time).toLocaleDateString("es-ES", { timeZone: zone });
            const day = days.get(date) ?? [];
            day.push(row);
            days.set(date, day);
          }
          const project = projects.find((p) => p.id === entry.project_id);
          return (
            <div key={entry.timer_group_id ?? entry.id}>
            <Card
              className="group items-stretch justify-between gap-2 p-4 sm:flex-row sm:items-center hover:border-primary/50 transition"

            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {project && (
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: project.color }}
                  />
                )}
                <div className="min-w-0 wrap-anywhere">
                  <p className="font-medium text-foreground">{entry.task}</p>
                  <p className="text-xs text-muted-foreground">
                    {project ? project.name : "Sin proyecto"} •{" "}
                    {new Date(entry.start_time).toLocaleString("es-ES", { timeZone: zone,
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-3 sm:justify-end">
                <div className="text-lg font-mono font-bold text-primary tabular-nums">
                  {formatDuration(total)}
                  <span className="financial block text-sm text-right font-medium text-foreground">{earned.billed ? money(earned.cents) : "—"}</span>
                </div>

                {/* Botón Play para reanudar */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlay(entry);
                  }}
                  className="opacity-100 [@media(min-width:48rem)_and_(hover:hover)_and_(pointer:fine)_and_(not_(any-pointer:coarse))]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition text-green-500 hover:text-green-600 hover:bg-green-500/10"
                  title="Reanudar desde aquí"
                >
                  <Play className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Mover tarea a papelera"
                  title="Mover tarea completa a la papelera"
                  onClick={async () => {
                    if (!confirm("¿Mover la tarea completa y todas sus sesiones a la papelera?")) return;
                    const result = await changeTrash("move", entry.id, "task");
                    if (result.error) return alert(result.error);
                    router.refresh();
                  }}>
                  <Trash2 className="size-4 text-muted-foreground" />
                </Button>
              </div>
            </Card>
            <details className="px-4 py-2 text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                Tiempo por día · Ver y editar
              </summary>
              {Array.from(days, ([day, rows]) => (
                <details key={day} className="mt-2 rounded-lg bg-muted px-3">
                  <summary className="cursor-pointer py-3">
                    {day} · <strong>{formatDuration(rows.reduce((sum, row) => sum + (row.duration_ms ?? 0), 0))}</strong>
                  </summary>
                  {rows.map((session) => (
                <div key={session.id} className="flex items-center gap-2 border-b py-1">
                  <button type="button" className="min-w-0 flex-1 text-left py-2 wrap-anywhere"
                    onClick={() => setEditingEntry(session)}>
                    {new Date(session.start_time).toLocaleString("es-ES", { timeZone: zone })} · {formatDuration(session.duration_ms)}
                    <span className="block text-primary">Editar sesión</span>
                  </button>
                  <Button variant="ghost" size="icon" aria-label="Mover sesión a papelera"
                    className="shrink-0 text-destructive"
                    onClick={async () => {
                      if (confirm("¿Mover a la papelera solo esta sesión de " + formatDuration(session.duration_ms) + "?")) {
                        const result = await deleteTimeEntry(session.id);
                        if (result.error) return alert(result.error);
                        router.refresh();
                      }
                    }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                  ))}
                </details>
              ))}
            </details>
            </div>
          );
        })}
      </div>

      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          projects={projects}
          onClose={() => setEditingEntry(null)}
        />
      )}
    </>
  );
}
