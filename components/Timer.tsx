"use client";
import {LiveAmount} from "./Earnings";
import type { TaskGroup } from "@/lib/timerGroups";
import { confirmOverlap } from "@/lib/overlap";
import { useZone } from "@/components/Preferences";
import { TZDate } from "@date-fns/tz";

import { useState, useEffect, useRef } from "react";
import { wallTime, parseDuration } from "@/lib/time";
import { saveTimeEntry } from "@/app/actions";
import { useRouter } from "next/navigation";
import { showToast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Pomodoro from "./Pomodoro";
import { useSync } from "./Sync";
import { useElapsed } from "./useActiveTimer";
import { Card, CardContent } from "@/components/ui/card";
import {
  Play,
  Pause,
  Square,
  CalendarClock,
  Timer as TimerIcon,
  Check,
  CalendarDays,
  Hourglass,
  TimerReset,
} from "lucide-react";

type Project = { rate_cents: number | null; id: string; name: string; color: string };
type TimeEntry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number;
  project_id: string | null;
};

export default function Timer({
  entries,
  projects,
  activeEntry,
  userId,
}: {
  entries: TaskGroup[];
  projects: Project[];
  activeEntry?: TimeEntry | null;
  userId: string;
}) {
  const zone = useZone();
  const [mode, setMode] = useState<"stopwatch" | "manual" | "pomodoro" | "intervals">("stopwatch");
  const sync = useSync();
  const { timer, busy, change, refresh } = sync;
  const ready = sync.ready && sync.userId === userId;
  const elapsedTime = useElapsed(sync.snapshot);
  const isRunning = timer !== null;
  const isPaused = isRunning && !timer.running_since;
  const displayedTimer = mode === "stopwatch" ? timer : null;

  const [manualDuration, setManualDuration] = useState("00:30:00");
  const [manualDate, setManualDate] = useState(
    () => new TZDate(Date.now(), zone).toISOString().slice(0, 10),
  );
  const [saving, setSaving] = useState(false);
  const [manualTime, setManualTime] = useState("09:00");

  const [taskName, setTaskName] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const router = useRouter();

  const handledEntry = useRef<TimeEntry | null>(null);

  useEffect(() => {
    if (!activeEntry || handledEntry.current === activeEntry) return;
    handledEntry.current = activeEntry;
    if (!ready || busy) {
      showToast("Espera a que el cronómetro se sincronice", "info");
      return;
    }
    if (isRunning) {
      showToast("Ya hay un cronómetro activo en tu cuenta", "info");
      return;
    }
    void change("start", { p_entry_id: activeEntry.id }).then((started) => {
      if (started) setMode("stopwatch");
    });
  }, [activeEntry, ready, busy, isRunning, change]);

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleStartStopwatch = () => {
    if (!taskName.trim()) {
      showToast("Escribe la tarea primero", "error");
      return;
    }
    void change("start", { p_task: taskName, p_project_id: selectedProjectId || null });
  };

  const handleStopStopwatch = async () => {
    if (await change("stop")) {
      setTaskName("");
      setSelectedProjectId("");
      showToast("Tiempo guardado correctamente", "success");
    }
  };

  const handleSaveManual = async () => {
    if (!taskName.trim()) {
      showToast("Escribe la tarea primero", "error");
      return;
    }

    if (saving) return;
    const durationMs = parseDuration(manualDuration);
    if (!durationMs) {
      showToast("Usa HH:MM:SS con una duración mayor que cero", "error");
      return;
    }
    const startDateTime = wallTime(`${manualDate}T${manualTime}`, zone);

    if (!startDateTime) {
      showToast("Fecha u hora inválidas", "error");
      return;
    }

    try {
      setSaving(true);
      if (!await confirmOverlap(startDateTime.toISOString(), durationMs)) return;
      await saveTimeEntry(
        taskName,
        startDateTime.toISOString(),
        durationMs,
        selectedProjectId || null,
      );
      showToast("Tiempo manual guardado", "success");
      setTaskName("");
      router.refresh();
    } catch (e) {
      showToast("Error al guardar", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="max-w-3xl mx-auto" suppressHydrationWarning>
      <CardContent className="p-3 sm:p-6">
        {/* Toggle de modo */}
        <div className="grid grid-cols-2 gap-2 mb-6 border-b border-border pb-4 sm:flex sm:flex-wrap [&>button]:min-h-11 [&>button]:px-1 [&>button]:text-xs sm:[&>button]:px-3 sm:[&>button]:text-sm">
          <Button
            variant={mode === "stopwatch" ? "default" : "ghost"}
            aria-pressed={mode === "stopwatch"}
            onClick={() => setMode("stopwatch")}
            className="gap-2"
          >
            <TimerIcon className="h-4 w-4" /> Cronómetro
          </Button>
          <Button
            variant={mode === "manual" ? "default" : "ghost"}
            aria-pressed={mode === "manual"}
            onClick={() => setMode("manual")}
            className="gap-2"
          >
            <CalendarClock className="h-4 w-4" /> Entrada Manual
          </Button>
          <Button
            variant={mode === "pomodoro" ? "default" : "ghost"}
            aria-pressed={mode === "pomodoro"}
            onClick={() => setMode("pomodoro")}
            className="gap-2"
          >
            <Hourglass className="h-4 w-4" /> Pomodoro
          </Button>
          <Button
            variant={mode === "intervals" ? "default" : "ghost"}
            aria-pressed={mode === "intervals"}
            onClick={() => setMode("intervals")}
            className="gap-2"
          >
            <TimerReset className="h-4 w-4" /> Manual timer
          </Button>
        </div>

        {mode === "intervals" && <Pomodoro manual />}
        <div hidden={mode !== "pomodoro"}>
          <Pomodoro />
        </div>

        <div className={mode === "pomodoro" || mode === "intervals" ? "hidden" : "flex flex-col gap-4"}>
          {mode === "stopwatch" && !ready && (
            <div role="status" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>Cronómetro pendiente de sincronización</span>
              <Button variant="outline" size="sm" onClick={() => void refresh()}>Reintentar</Button>
            </div>
          )}
          <Input
            type="text"
            placeholder="¿En qué estás trabajando?"
            value={displayedTimer?.task ?? taskName}
            onChange={(e) => setTaskName(e.target.value)}
            disabled={displayedTimer !== null}
            className="text-lg"
          />

          <Select
            value={displayedTimer ? (displayedTimer.project_id ?? "") : selectedProjectId}
            onValueChange={setSelectedProjectId}
            disabled={displayedTimer !== null}
          >
            <SelectTrigger className="max-w-full">
              <SelectValue placeholder="-- Sin Proyecto --" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {mode === "stopwatch" ? (
            <div
              className="mt-4 flex flex-col items-center gap-3 rounded-lg bg-muted p-3 sm:flex-row sm:flex-wrap sm:justify-between sm:p-4"
              suppressHydrationWarning
            >
              <div className="flex min-w-0 max-w-full flex-wrap items-center justify-center gap-2 font-mono text-3xl font-bold tabular-nums text-foreground sm:text-5xl">
                {formatTime(elapsedTime)}
                {ready && displayedTimer && <LiveAmount groups={entries} rate={projects.find(p=>p.id===displayedTimer.project_id)?.rate_cents??null} elapsed={elapsedTime}/> }
                {isPaused && (
                  <span className="text-sm text-yellow-500">
                    (PAUSADO)
                  </span>
                )}
              </div>
              <div className="flex w-full flex-wrap justify-center gap-2 sm:w-auto">
                {!isRunning ? (
                  <Button
                    onClick={handleStartStopwatch}
                    disabled={!ready || busy}
                    size="lg"
                    className="gap-2"
                  >
                    <Play className="h-5 w-5" /> Iniciar
                  </Button>
                ) : isPaused ? (
                  <>
                    <Button
                      onClick={() => void change("resume")}
                      disabled={!ready || busy}
                      variant="secondary"
                      size="lg"
                      className="min-h-11 gap-2"
                    >
                      <Play className="h-5 w-5" /> Reanudar
                    </Button>
                    <Button
                      onClick={handleStopStopwatch}
                      disabled={!ready || busy}
                      size="lg"
                      className="min-h-11 gap-2 bg-red-700 text-white hover:bg-red-800"
                    >
                      <Square className="h-5 w-5" /> Detener
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      onClick={() => void change("pause")}
                      disabled={!ready || busy}
                      size="lg"
                      className="min-h-11 gap-2 bg-yellow-500 text-slate-950 hover:bg-yellow-400"
                    >
                      <Pause className="h-5 w-5" /> Pausar
                    </Button>
                    <Button
                      onClick={handleStopStopwatch}
                      disabled={!ready || busy}
                      size="lg"
                      className="min-h-11 gap-2 bg-red-700 text-white hover:bg-red-800"
                    >
                      <Square className="h-5 w-5" /> Detener
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-4 p-4 bg-muted rounded-lg border border-border">
              <p className="text-sm font-medium text-foreground mb-3 flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" /> ¿Cuándo
                ocurrió esto?
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="min-w-0">
                  <label className="block text-xs text-muted-foreground mb-1">
                    Fecha
                  </label>
                  <Input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs text-muted-foreground mb-1">
                    Hora de inicio
                  </label>
                  <Input
                    type="time"
                    value={manualTime}
                    onChange={(e) => setManualTime(e.target.value)}
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs text-muted-foreground mb-1">
                    Duración (HH:MM:SS)
                  </label>
                  <Input
                    type="text"
                    value={manualDuration}
                    onChange={(e) => setManualDuration(e.target.value)}
                    className="font-mono text-center"
                  />
                </div>
              </div>
              <Button
                disabled={saving} onClick={handleSaveManual}
                className="w-full gap-2"
                variant="secondary"
              >
                <Check className="h-4 w-4" /> Guardar Entrada Manual
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
