"use client";

import { useState, useEffect, useRef } from "react";
import { saveTimeEntry, updateTimeEntry } from "@/app/actions";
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
} from "lucide-react";

type Project = { id: string; name: string; color: string };
type TimeEntry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number;
  project_id: string | null;
};

function getElapsedMs(countingStartMs: number, totalPausedMs: number, now: number) {
  return Math.max(0, now - countingStartMs - totalPausedMs);
}

export default function Timer({
  projects,
  activeEntry,
}: {
  projects: Project[];
  activeEntry?: TimeEntry | null;
}) {
  const [mode, setMode] = useState<"stopwatch" | "manual" | "pomodoro">("stopwatch");

  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [startTimeISO, setStartTimeISO] = useState<string | null>(null);
  const [countingStartMs, setCountingStartMs] = useState<number | null>(null);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [totalPausedMs, setTotalPausedMs] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const [resumingEntryId, setResumingEntryId] = useState<string | null>(null);

  const [manualDuration, setManualDuration] = useState("00:30:00");
  const [manualDate, setManualDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [manualTime, setManualTime] = useState("09:00");

  const [taskName, setTaskName] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const router = useRouter();

  useEffect(() => {
    const saved = localStorage.getItem("timer_state");
    if (saved) {
      try {
        const state = JSON.parse(saved);
        setTaskName(state.taskName || "");
        setSelectedProjectId(state.selectedProjectId || "");
        setStartTimeISO(state.startTimeISO || null);
        setResumingEntryId(state.resumingEntryId || null);
        setTotalPausedMs(state.totalPausedMs || 0);

        if (state.isRunning && state.startTimeISO) {
          setIsRunning(true);
          setIsPaused(state.isPaused || false);
          const now = Date.now();
          const pausedMs = state.totalPausedMs || 0;
          const anchor = state.countingStartMs ??
            (state.isPaused || state.resumingEntryId
              ? now - (state.elapsedTime || 0) - pausedMs
              : new Date(state.startTimeISO).getTime());
          const pauseStart = state.isPaused ? (state.pausedAt ?? now) : null;
          setCountingStartMs(anchor);
          setPausedAt(pauseStart);
          setElapsedTime(getElapsedMs(anchor, pausedMs, pauseStart ?? now));
        } else if (state.elapsedTime) {
          setElapsedTime(state.elapsedTime);
        }
      } catch (e) {
        console.error("Error cargando estado del timer:", e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      "timer_state",
      JSON.stringify({
        isRunning,
        isPaused,
        taskName,
        selectedProjectId,
        elapsedTime,
        startTimeISO,
        countingStartMs,
        pausedAt,
        resumingEntryId,
        totalPausedMs,
      }),
    );
  }, [
    isRunning,
    isPaused,
    taskName,
    selectedProjectId,
    elapsedTime,
    startTimeISO,
    countingStartMs,
    pausedAt,
    resumingEntryId,
    totalPausedMs,
  ]);

  useEffect(() => {
    if (isRunning && !isPaused && countingStartMs !== null) {
      intervalRef.current = setInterval(() => {
        setElapsedTime(getElapsedMs(countingStartMs, totalPausedMs, Date.now()));
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRunning, isPaused, countingStartMs, totalPausedMs]);

  useEffect(() => {
    if (activeEntry && !isRunning) {
      setTaskName(activeEntry.task);
      setSelectedProjectId(activeEntry.project_id || "");
      setStartTimeISO(activeEntry.start_time);
      setCountingStartMs(Date.now() - activeEntry.duration_ms);
      setPausedAt(null);
      setElapsedTime(activeEntry.duration_ms);
      setMode("stopwatch");
      setResumingEntryId(activeEntry.id);
      setTotalPausedMs(0);
      setIsRunning(true);
      setIsPaused(false);
      showToast("Cronómetro reanudado", "success");
    }
  }, [activeEntry]);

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
    const now = Date.now();
    setStartTimeISO(new Date(now).toISOString());
    setCountingStartMs(now);
    setPausedAt(null);
    setIsRunning(true);
    setIsPaused(false);
    setElapsedTime(0);
    setTotalPausedMs(0);
    setResumingEntryId(null);
  };

  const handlePause = () => {
    const now = Date.now();
    if (countingStartMs !== null) {
      setElapsedTime(getElapsedMs(countingStartMs, totalPausedMs, now));
    }
    setIsPaused(true);
    setPausedAt(now);
    showToast("Pausado", "info");
  };

  const handleResume = () => {
    if (pausedAt !== null) {
      const pauseDuration = Date.now() - pausedAt;
      setTotalPausedMs((prev) => prev + pauseDuration);
    }
    setIsPaused(false);
    setPausedAt(null);
    showToast("Reanudado", "success");
  };

  const handleStopStopwatch = async () => {
    setIsRunning(false);
    setIsPaused(false);

    const durationMs = countingStartMs === null
      ? elapsedTime
      : getElapsedMs(countingStartMs, totalPausedMs, pausedAt ?? Date.now());

    if (startTimeISO && durationMs > 0) {
      try {
        if (resumingEntryId) {
          await updateTimeEntry(resumingEntryId, {
            task: taskName,
            start_time: startTimeISO,
            duration_ms: durationMs,
            project_id: selectedProjectId || null,
            end_time: new Date(
              new Date(startTimeISO).getTime() + durationMs,
            ).toISOString(),
          });
          showToast("Registro actualizado", "success");
        } else {
          await saveTimeEntry(
            taskName,
            startTimeISO,
            durationMs,
            selectedProjectId || null,
          );
          showToast("Tiempo guardado correctamente", "success");
        }
        router.refresh();
      } catch (e) {
        showToast("Error al guardar el tiempo", "error");
      }
    }
    resetTimer();
  };

  const handleSaveManual = async () => {
    if (!taskName.trim()) {
      showToast("Escribe la tarea primero", "error");
      return;
    }

    const [h, m, s] = manualDuration.split(":").map(Number);
    const durationMs = (h * 3600 + m * 60 + s) * 1000;
    const startDateTime = new Date(`${manualDate}T${manualTime}:00`);

    if (isNaN(startDateTime.getTime())) {
      showToast("Fecha u hora inválidas", "error");
      return;
    }

    try {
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
    }
  };

  const resetTimer = () => {
    setElapsedTime(0);
    setTaskName("");
    setSelectedProjectId("");
    setStartTimeISO(null);
    setCountingStartMs(null);
    setIsRunning(false);
    setIsPaused(false);
    setPausedAt(null);
    setTotalPausedMs(0);
    setResumingEntryId(null);
    localStorage.removeItem("timer_state");
  };

  return (
    <Card className="max-w-3xl mx-auto" suppressHydrationWarning>
      <CardContent className="p-3 sm:p-6">
        {/* Toggle de modo */}
        <div className="flex flex-wrap gap-2 mb-6 border-b border-border pb-4">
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
        </div>

        <div hidden={mode !== "pomodoro"}>
          <Pomodoro />
        </div>

        <div className={mode === "pomodoro" ? "hidden" : "flex flex-col gap-4"}>
          <Input
            type="text"
            placeholder="¿En qué estás trabajando?"
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            disabled={isRunning}
            className="text-lg"
          />

          <Select
            value={selectedProjectId}
            onValueChange={setSelectedProjectId}
            disabled={isRunning}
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
                    size="lg"
                    className="gap-2"
                  >
                    <Play className="h-5 w-5" /> Iniciar
                  </Button>
                ) : isPaused ? (
                  <>
                    <Button
                      onClick={handleResume}
                      variant="secondary"
                      size="lg"
                      className="min-h-11 gap-2"
                    >
                      <Play className="h-5 w-5" /> Reanudar
                    </Button>
                    <Button
                      onClick={handleStopStopwatch}
                      size="lg"
                      className="min-h-11 gap-2 bg-red-700 text-white hover:bg-red-800"
                    >
                      <Square className="h-5 w-5" /> Detener
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      onClick={handlePause}
                      size="lg"
                      className="min-h-11 gap-2 bg-yellow-500 text-slate-950 hover:bg-yellow-400"
                    >
                      <Pause className="h-5 w-5" /> Pausar
                    </Button>
                    <Button
                      onClick={handleStopStopwatch}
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
                onClick={handleSaveManual}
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
