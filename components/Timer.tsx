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
import { Card, CardContent } from "@/components/ui/card";
import {
  Play,
  Pause,
  Square,
  CalendarClock,
  Timer as TimerIcon,
  Check,
  CalendarDays,
} from "lucide-react";

type Project = { id: string; name: string; color: string };
type TimeEntry = {
  id: string;
  task: string;
  start_time: string;
  duration_ms: number;
  project_id: string | null;
};

export default function Timer({
  projects,
  activeEntry,
}: {
  projects: Project[];
  activeEntry?: TimeEntry | null;
}) {
  const [mode, setMode] = useState<"stopwatch" | "manual">("stopwatch");

  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [startTimeISO, setStartTimeISO] = useState<string | null>(null);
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
          const elapsed =
            Date.now() -
            new Date(state.startTimeISO).getTime() -
            (state.totalPausedMs || 0);
          setElapsedTime(Math.max(0, elapsed));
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
    resumingEntryId,
    totalPausedMs,
  ]);

  useEffect(() => {
    if (isRunning && !isPaused && startTimeISO) {
      intervalRef.current = setInterval(() => {
        const elapsed =
          Date.now() - new Date(startTimeISO).getTime() - totalPausedMs;
        setElapsedTime(Math.max(0, elapsed));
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
  }, [isRunning, isPaused, startTimeISO, totalPausedMs]);

  useEffect(() => {
    if (activeEntry && !isRunning) {
      setTaskName(activeEntry.task);
      setSelectedProjectId(activeEntry.project_id || "");
      setStartTimeISO(activeEntry.start_time);
      setElapsedTime(activeEntry.duration_ms);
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
    const now = new Date().toISOString();
    setStartTimeISO(now);
    setIsRunning(true);
    setIsPaused(false);
    setElapsedTime(0);
    setTotalPausedMs(0);
    setResumingEntryId(null);
  };

  const handlePause = () => {
    setIsPaused(true);
    setPausedAt(Date.now());
    showToast("Pausado", "info");
  };

  const handleResume = () => {
    if (pausedAt) {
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

    if (startTimeISO && elapsedTime > 0) {
      try {
        if (resumingEntryId) {
          await updateTimeEntry(resumingEntryId, {
            task: taskName,
            start_time: startTimeISO,
            duration_ms: elapsedTime,
            project_id: selectedProjectId || null,
            end_time: new Date(
              new Date(startTimeISO).getTime() + elapsedTime,
            ).toISOString(),
          });
          showToast("Registro actualizado", "success");
        } else {
          await saveTimeEntry(
            taskName,
            startTimeISO,
            elapsedTime,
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
    setIsRunning(false);
    setIsPaused(false);
    setPausedAt(null);
    setTotalPausedMs(0);
    setResumingEntryId(null);
    localStorage.removeItem("timer_state");
  };

  return (
    <Card className="max-w-3xl mx-auto" suppressHydrationWarning>
      <CardContent className="p-6">
        {/* Toggle de modo */}
        <div className="flex gap-2 mb-6 border-b border-border pb-4">
          <Button
            variant={mode === "stopwatch" ? "default" : "ghost"}
            onClick={() => setMode("stopwatch")}
            className="gap-2"
          >
            <TimerIcon className="h-4 w-4" /> Cronómetro
          </Button>
          <Button
            variant={mode === "manual" ? "default" : "ghost"}
            onClick={() => setMode("manual")}
            className="gap-2"
          >
            <CalendarClock className="h-4 w-4" /> Entrada Manual
          </Button>
        </div>

        <div className="flex flex-col gap-4">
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
            <SelectTrigger>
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
              className="flex items-center justify-between gap-4 mt-4 p-4 bg-muted rounded-lg"
              suppressHydrationWarning
            >
              <div className="text-5xl font-mono font-bold text-foreground tabular-nums">
                {formatTime(elapsedTime)}
                {isPaused && (
                  <span className="text-sm text-yellow-500 ml-2 align-middle">
                    (PAUSADO)
                  </span>
                )}
              </div>
              <div className="flex gap-2">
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
                      className="gap-2"
                    >
                      <Play className="h-5 w-5" /> Reanudar
                    </Button>
                    <Button
                      onClick={handleStopStopwatch}
                      variant="destructive"
                      size="lg"
                      className="gap-2"
                    >
                      <Square className="h-5 w-5" /> Detener
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      onClick={handlePause}
                      size="lg"
                      className="gap-2 bg-yellow-500 hover:bg-yellow-600 text-white"
                    >
                      <Pause className="h-5 w-5" /> Pausar
                    </Button>
                    <Button
                      onClick={handleStopStopwatch}
                      variant="destructive"
                      size="lg"
                      className="gap-2"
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
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Fecha
                  </label>
                  <Input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Hora de inicio
                  </label>
                  <Input
                    type="time"
                    value={manualTime}
                    onChange={(e) => setManualTime(e.target.value)}
                  />
                </div>
                <div>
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
