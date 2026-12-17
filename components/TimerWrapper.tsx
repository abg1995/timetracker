"use client";

import { useState, useEffect } from "react";
import Timer from "./Timer";
import EntryList from "./EntryList";
import AddProject from "./AddProject";
import { TimeSummary, TaskSearch } from "./TaskTools";
import { Folder } from "lucide-react";

type Project = { rate_cents: number | null; id: string; name: string; color: string };

import type { TaskGroup } from "@/lib/timerGroups";

// Tipo que espera el Timer (duration_ms siempre es number)
type TimeEntry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number;
  project_id: string | null;
};

export default function TimerWrapper({
  projects,
  entries,
  userId,
}: {
  projects: Project[];
  entries: TaskGroup[];
  userId: string;
}) {
  const [activeEntry, setActiveEntry] = useState<TimeEntry | null>(null);

  useEffect(() => {
    const handleResume = (e: Event) => {
      const entry = (e as CustomEvent).detail;
      setActiveEntry(entry);
    };

    window.addEventListener("resumeEntry", handleResume);
    return () => window.removeEventListener("resumeEntry", handleResume);
  }, []);

  return (
    <>
      <TimeSummary entries={entries} />
      <Timer entries={entries} projects={projects} activeEntry={activeEntry} userId={userId} />

      <div className="max-w-3xl mx-auto mt-10">
        <h2 className="text-xl font-semibold mb-4 text-foreground flex items-center gap-2">
          <Folder className="h-5 w-5 text-primary" /> Proyectos
        </h2>
        <AddProject />

        {projects.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {projects.map((p) => (
              <span
                key={p.id}
                className="flex max-w-full items-center gap-2 bg-card px-3 py-1 rounded-full border border-border text-sm text-foreground"
              >
                <span
                  className="w-3 h-3 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <span className="min-w-0 wrap-anywhere">{p.name}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="max-w-3xl mx-auto mt-12 mb-20">
        <TaskSearch entries={entries} projects={projects}>
          {(visible) => <EntryList
          entries={visible}
          projects={projects}
          // ✅ AQUÍ ESTÁ EL FIX: Convertimos duration_ms null a 0 para que encaje con TimeEntry
          onPlay={(entry) =>
            setActiveEntry({ ...entry, duration_ms: entry.duration_ms || 0 })
          }
        />}
        </TaskSearch>
      </div>
    </>
  );
}
