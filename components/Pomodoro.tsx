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

function usePomodoroTimer(manual = false) {
  const [work, setWork] = useState("45");
  const [rest, setRest] = useState("10");
  const valid = [work, rest].every(v => /^\d{1,3}$/.test(v) && Number(v) > 0);
  const lengths = manual ? {
    focus: valid ? Number(work) * 60_000 : 0,
    break: valid ? Number(rest) * 60_000 : 0,
    long: 0,
  } : durations;
  const [phase, setPhase] = useState<Phase>("focus");
  const [remainingMs, setRemainingMs] = useState(lengths.focus);
  const [deadline, setDeadline] = useState<number | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const [round, setRound] = useState(1);
  const nextPhase = phase !== "focus" ? "focus" : !manual && round === 4 ? "long" : "break";
  const [started, setStarted] = useState(false);
  const finished = started && remainingMs === 0;
  const shown = started ? remainingMs : lengths[phase];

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
        (manual ? "Manual timer · " : "Pomodoro · ") + (phase === "focus" ? "Trabajo terminado" : "Descanso terminado"),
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
  }, [deadline, phase, manual]);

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

    if (!valid) return;
    const duration = finished ? lengths[nextPhase] : shown;
    setStarted(true);
    if (finished) {
      if (nextPhase === "focus") setRound(manual ? round + 1 : round % 4 + 1);
      setPhase(nextPhase);
    }
    setRemainingMs(duration);
    setDeadline(Date.now() + duration);
  }

  function reset() {
    setDeadline(null);
    setStarted(false);
    if (manual) {
      setPhase("focus");
      setRound(1);
    }
    setRemainingMs(lengths[manual ? "focus" : phase]);
  }

  return { work, rest, setWork, setRest, valid, started, lengths, round, phase, remainingMs: shown, deadline, nextPhase, finished, handleToggle, reset };
}

const PomodoroContext = createContext<ReturnType<typeof usePomodoroTimer> | null>(null);

const ManualContext = createContext<ReturnType<typeof usePomodoroTimer> | null>(null);

export function PomodoroProvider({ children }: { children: ReactNode }) {
  const timer = usePomodoroTimer();
  const custom = usePomodoroTimer(true);
  return <PomodoroContext.Provider value={timer}>
    <ManualContext.Provider value={custom}>{children}</ManualContext.Provider>
  </PomodoroContext.Provider>;
}

export default function Pomodoro({ manual = false }: { manual?: boolean }) {
  const timer = useContext(manual ? ManualContext : PomodoroContext);
  if (!timer) throw new Error("Pomodoro requires PomodoroProvider");
  const { round, phase, remainingMs, deadline, nextPhase, finished, handleToggle, reset } = timer;

  const {work,rest,setWork,setRest,valid,started,lengths} = timer;
  const seconds = Math.ceil(remainingMs / 1000);
  const display = [
    Math.floor(seconds / 60),
    seconds % 60,
  ].map((value) => String(value).padStart(2, "0")).join(":");
  const phaseLabel = manual ? (phase === "focus" ? "Trabajo" : "Descanso") : phase === "focus" ? "Concentración" : phase === "long" ? "Descanso largo" : "Descanso corto";
  const buttonLabel = deadline !== null
    ? "Pausar"
    : finished
      ? manual ? (nextPhase === "focus" ? "Iniciar trabajo" : "Iniciar descanso")
      : (nextPhase === "focus" ? "Iniciar concentración" : nextPhase === "long" ? "Descanso largo · 15 min" : "Descanso · 5 min")
      : started ? "Reanudar" : "Iniciar";

  return (
    <section aria-label={manual ? "Manual timer" : "Temporizador Pomodoro"} className="rounded-lg border border-border bg-muted p-4 text-center sm:p-8">
      {manual ? <>
        <div className="mx-auto mb-5 grid max-w-sm grid-cols-2 gap-3">
          {(["Trabajo", "Descanso"] as const).map((name,i) => (
            <label key={name} className="min-w-0 text-sm text-muted-foreground">
              {name} (min)
              <input type="number" inputMode="numeric" min={1} max={999} step={1}
                className="mt-1 w-full rounded-lg border bg-background px-2 py-2 text-center text-lg font-semibold text-foreground disabled:opacity-75"
                disabled={started} value={i ? rest : work}
                onChange={e => (i ? setRest : setWork)(e.target.value)} />
            </label>
          ))}
        </div>
        {!valid && <p role="alert">Introduce entre 1 y 999 minutos enteros en cada campo.</p>}
        <p className="font-semibold">{phaseLabel} · Ciclo {round}</p>
        {valid && <p className="text-sm text-muted-foreground">
          Después, {nextPhase === "focus" ? work + " min de trabajo" : rest + " min de descanso"}
        </p>}
      </> : <>
      <p className="text-sm font-semibold text-foreground">{phaseLabel} · Bloque {round} de 4</p>
      <div aria-hidden="true" className="flex justify-center gap-2 my-3">
        {[1, 2, 3, 4].map(n => (
          <span key={n} className={`h-2 w-8 rounded-full ${n < round || (n === round && (phase !== "focus" || finished)) ? "bg-emerald-500" : n === round ? "bg-primary" : "bg-foreground/20"}`} />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {nextPhase === "focus" ? "Después, 25 min de concentración" : nextPhase === "long" ? "Después, 15 min de descanso largo" : "Después, 5 min de descanso"}
      </p>
      </>}
      <div
        role="timer"
        className="mt-2 font-mono text-[clamp(3rem,16vw,7rem)] leading-none font-bold tracking-tight tabular-nums text-foreground"
      >
        {valid ? display : "--:--"}
      </div>
      <div className="mx-auto mt-5 h-2 max-w-sm overflow-hidden rounded-full bg-background" aria-hidden="true">
        <div
          className={phase === "focus" ? "h-full bg-primary" : "h-full bg-emerald-500"}
          style={{ width: `${(remainingMs / (lengths[phase] || 1)) * 100}%` }}
        />
      </div>
      {finished && <p className="mt-4 text-sm text-muted-foreground" role="status">{phaseLabel} · Fin del tiempo</p>}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button size="lg" className="min-h-11 gap-2" disabled={!valid} onClick={handleToggle}>
          {deadline !== null ? <Pause /> : <Play />}
          {buttonLabel}
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="min-h-11 gap-2"
          onClick={reset}
          disabled={!started}
        >
          <RotateCcw /> {manual ? "Reiniciar ciclo" : "Reiniciar fase"}
        </Button>
      </div>
      {manual && started && <p className="mt-3 text-xs text-muted-foreground">Reinicia el ciclo para editar los minutos.</p>}
    </section>
  );
}
