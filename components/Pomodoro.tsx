"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/Toast";

const durations = { focus: 25 * 60_000, break: 5 * 60_000, long: 15 * 60_000 };
type Phase = keyof typeof durations;

function playChime(audio: AudioContext) {
  const start = audio.currentTime;
  for (const [index, frequency] of [523, 659, 784].entries()) {
    const time = start + index * 0.18;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = "sine";
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, time);
    volume.gain.linearRampToValueAtTime(0.2, time + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
    tone.connect(volume);
    volume.connect(audio.destination);
    tone.start(time);
    tone.stop(time + 0.25);
  }
}

function usePomodoroTimer() {
  const [phase, setPhase] = useState<Phase>("focus");
  const [remainingMs, setRemainingMs] = useState(durations.focus);
  const [deadline, setDeadline] = useState<number | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const [round, setRound] = useState(1);
  const nextPhase = phase !== "focus" ? "focus" : round === 4 ? "long" : "break";
  const finished = remainingMs === 0;

  useEffect(() => {
    if (deadline === null) return;
    let completed = false;

    const update = () => {
      if (completed) return;
      const remaining = Math.max(0, deadline - Date.now());
      setRemainingMs(remaining);
      if (remaining > 0) return;

      completed = true;
      setDeadline(null);
      showToast(
        phase === "focus" ? "Concentración terminada" : "Descanso terminado",
        "success",
      );
      const context = audio.current;
      if (context?.state === "running") playChime(context);
    };

    const interval = window.setInterval(update, 200);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, [deadline, phase]);

  useEffect(() => () => {
    const context = audio.current;
    audio.current = null;
    if (context && context.state !== "closed") void context.close().catch(() => {});
  }, []);

  function handleToggle() {
    if (deadline !== null) {
      // Let the completion effect announce a countdown that has just expired.
      const remaining = deadline - Date.now();
      if (remaining > 0) {
        setRemainingMs(remaining);
        setDeadline(null);
      }
      return;
    }

    // Unlock audio while the start button's user gesture is still active.
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => {});
    } catch {
      // The visual completion notice still works without browser audio.
    }

    const duration = finished ? durations[nextPhase] : remainingMs;
    if (finished) {
      if (nextPhase === "focus") setRound(round % 4 + 1);
      setPhase(nextPhase);
    }
    setRemainingMs(duration);
    setDeadline(Date.now() + duration);
  }

  function reset() {
    setDeadline(null);
    setRemainingMs(durations[phase]);
  }

  return { round, phase, remainingMs, deadline, nextPhase, finished, handleToggle, reset };
}

const PomodoroContext = createContext<ReturnType<typeof usePomodoroTimer> | null>(null);

export function PomodoroProvider({ children }: { children: ReactNode }) {
  const timer = usePomodoroTimer();
  return <PomodoroContext.Provider value={timer}>{children}</PomodoroContext.Provider>;
}

export default function Pomodoro() {
  const timer = useContext(PomodoroContext);
  if (!timer) throw new Error("Pomodoro requires PomodoroProvider");
  const { round, phase, remainingMs, deadline, nextPhase, finished, handleToggle, reset } = timer;

  const seconds = Math.ceil(remainingMs / 1000);
  const display = [
    Math.floor(seconds / 60),
    seconds % 60,
  ].map((value) => String(value).padStart(2, "0")).join(":");
  const phaseLabel = phase === "focus" ? "Concentración" : phase === "long" ? "Descanso largo" : "Descanso corto";
  const buttonLabel = deadline !== null
    ? "Pausar"
    : finished
      ? (nextPhase === "focus" ? "Iniciar concentración" : nextPhase === "long" ? "Descanso largo · 15 min" : "Descanso · 5 min")
      : remainingMs === durations[phase] ? "Iniciar" : "Reanudar";

  return (
    <section aria-label="Temporizador Pomodoro" className="rounded-lg border border-border bg-muted p-4 text-center sm:p-8">
      <p className="text-sm font-semibold text-foreground">{phaseLabel} · Bloque {round} de 4</p>
      <div aria-hidden="true" className="flex justify-center gap-2 my-3">
        {[1, 2, 3, 4].map(n => (
          <span key={n} className={`h-2 w-8 rounded-full ${n < round || (n === round && (phase !== "focus" || finished)) ? "bg-emerald-500" : n === round ? "bg-primary" : "bg-foreground/20"}`} />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {nextPhase === "focus" ? "Después, 25 min de concentración" : nextPhase === "long" ? "Después, 15 min de descanso largo" : "Después, 5 min de descanso"}
      </p>
      <div
        role="timer"
        className="mt-2 font-mono text-[clamp(3rem,16vw,7rem)] leading-none font-bold tracking-tight tabular-nums text-foreground"
      >
        {display}
      </div>
      <div className="mx-auto mt-5 h-2 max-w-sm overflow-hidden rounded-full bg-background" aria-hidden="true">
        <div
          className={phase === "focus" ? "h-full bg-primary" : "h-full bg-emerald-500"}
          style={{ width: `${(remainingMs / durations[phase]) * 100}%` }}
        />
      </div>
      {finished && <p className="mt-4 text-sm text-muted-foreground" role="status">{phaseLabel} · Fin del tiempo</p>}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button size="lg" className="min-h-11 gap-2" onClick={handleToggle}>
          {deadline !== null ? <Pause /> : <Play />}
          {buttonLabel}
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="min-h-11 gap-2"
          onClick={reset}
          disabled={remainingMs === durations[phase] && deadline === null}
        >
          <RotateCcw /> Reiniciar fase
        </Button>
      </div>
    </section>
  );
}
