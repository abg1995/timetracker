"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createClient } from "@/utils/supabase/client";
import { useActiveTimer } from "./useActiveTimer";
import { useZone } from "./Preferences";
import { RefreshCw } from "lucide-react";

const Context = createContext<ReturnType<typeof useActiveTimer> | null>(null);

export function useSync() {
  const state = useContext(Context);
  if (!state) throw new Error("Missing SyncProvider");
  return state;
}

function Connection({ id, children }: { id: string; children: ReactNode }) {
  const state = useActiveTimer(id);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState("");
  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((_event, session) => {
      setId(session?.user.id ?? "");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return <Connection key={id} id={id}>{children}</Connection>;
}

export function SyncStatus() {
  const { online, failed, ready, live, snapshot, refresh, userId } = useSync();
  const zone = useZone();
  const label = !online ? "Sin conexión" : failed ? "Error de sincronización"
    : !ready ? "Conectando…" : live ? "En directo" : "Consulta periódica";
  const last = snapshot && new Date(snapshot.server_now).toLocaleTimeString("es-ES", { timeZone: zone });
  return (
    <div className="mb-4 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span role="status" className="inline-flex items-center gap-2">
        <span className={`size-2 rounded-full ${!online || failed ? "bg-red-500" : ready && live ? "bg-emerald-500" : "bg-amber-500"}`} />
        Cronómetro · {label}
      </span>
      {last && <span>Última sincronización {last}</span>}
      {online && userId && <button aria-label="Sincronizar cronómetro" className="p-2 rounded-lg hover:bg-muted"
        onClick={() => void refresh()}><RefreshCw size={16}/></button>}
      {(!online || failed) && <p className="w-full text-right text-foreground">No se pueden confirmar cambios. Si había un cronómetro activo, comprueba su estado al reconectar.</p>}
    </div>
  );
}
