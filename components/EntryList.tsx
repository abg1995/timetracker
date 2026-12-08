"use client";

import { useState } from "react";
import { deleteTimeEntry } from "@/app/actions";
import { useRouter } from "next/navigation";
import EditEntryModal from "./EditEntryModal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Play, Trash2, Clock } from "lucide-react";

type Project = { id: string; name: string; color: string };
type Entry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number | null;
  project_id: string | null;
};

export default function EntryList({
  entries,
  projects,
  onPlay,
}: {
  entries: Entry[];
  projects: Project[];
  onPlay: (entry: Entry) => void;
}) {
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
        {entries.map((entry) => {
          const project = projects.find((p) => p.id === entry.project_id);
          return (
            <Card
              key={entry.id}
              className="group items-stretch justify-between gap-2 p-4 sm:flex-row sm:items-center hover:border-primary/50 transition cursor-pointer"
              onClick={() => setEditingEntry(entry)}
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
                    {new Date(entry.start_time).toLocaleString("es-ES", {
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
                  {formatDuration(entry.duration_ms)}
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

                {/* Botón Borrar */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (confirm("¿Borrar este registro?")) {
                      await deleteTimeEntry(entry.id);
                      router.refresh();
                    }
                  }}
                  className="opacity-0 group-hover:opacity-100 transition text-destructive hover:bg-destructive/10"
                  title="Eliminar"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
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
