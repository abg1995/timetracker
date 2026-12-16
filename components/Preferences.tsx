"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ThemeProvider, useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Globe, SunMoon } from "lucide-react";

const key = "tracker.timezone";
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

function readZone() {
  try {
    const saved = localStorage.getItem(key);
    if (saved && saved !== "auto") {
      new Intl.DateTimeFormat("es", { timeZone: saved });
      return saved;
    }
  } catch {}
  return "auto";
}

const Preferences = createContext({
  zone: "UTC", choice: "auto", choose: (_zone: string) => {}, saved: true,
});
export const useZone = () => useContext(Preferences).zone;

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const login = usePathname() === "/login";
  const [choice, setChoice] = useState("auto");
  const [device, setDevice] = useState("UTC");
  const [saved, setSaved] = useState(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const update = () => { setDevice(deviceZone()); setChoice(readZone()); };
    update();
    setMounted(true);
    window.addEventListener("storage", update);
    const detect = () => setDevice(deviceZone());
    window.addEventListener("focus", detect);
    document.addEventListener("visibilitychange", detect);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("focus", detect);
      document.removeEventListener("visibilitychange", detect);
    };
  }, []);
  function choose(value: string) {
    setChoice(value);
    try { localStorage.setItem(key, value); setSaved(true); }
    catch { setSaved(false); }
  }
  const zone = choice === "auto" ? device : choice;
  return (
    <ThemeProvider attribute="class" storageKey="tracker.theme" defaultTheme="dark" enableSystem disableTransitionOnChange>
      <Preferences.Provider value={{ zone, choice, choose, saved }}>
        {mounted || login ? children : <div className="min-h-screen bg-background" aria-busy="true" />}
      </Preferences.Provider>
    </ThemeProvider>
  );
}

export function PreferenceFields() {
  const { theme, setTheme } = useTheme();
  const { zone, choice, choose, saved } = useContext(Preferences);
  const zones = Array.from(new Set(["UTC", deviceZone(), zone, "Europe/Madrid", "Asia/Makassar",
    "Asia/Kuala_Lumpur", "Asia/Bangkok", ...(Intl.supportedValuesOf?.("timeZone") ?? [])])).sort();
  return (
    <Card className="p-5 gap-5">
      <div>
        <h2 className="flex items-center gap-2 font-semibold"><SunMoon size={18}/> Apariencia</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {([["light","Claro"],["dark","Oscuro"],["system","Sistema"]] as const).map(([value,label]) =>
            <button key={value} aria-pressed={theme === value} onClick={() => setTheme(value)}
              className="min-h-11 flex-1 rounded-lg border px-3 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground">
              {label}
            </button>)}
        </div>
      </div>
      <div>
        <label htmlFor="zone" className="flex items-center gap-2 font-semibold"><Globe size={18}/> Zona horaria</label>
        <select id="zone" className="mt-3 w-full min-w-0 rounded-lg border bg-background p-3"
          value={choice} onChange={e => choose(e.target.value)}>
          <option value="auto">Automática · {deviceZone()}</option>
          {zones.map(z => <option key={z} value={z}>{z.replaceAll("_"," ")}</option>)}
        </select>
        <p className="mt-2 text-sm text-muted-foreground">
          Preferencias de este dispositivo. Los cronómetros en curso conservan la zona de inicio hasta que los detengas.
        </p>
        {!saved && <p role="alert">No se pudo guardar la zona en este dispositivo.</p>}
      </div>
    </Card>
  );
}
