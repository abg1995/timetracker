"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarDays, Clock, Search } from "lucide-react";
import { TZDate } from "@date-fns/tz";
import { useZone } from "./Preferences";
import { useSync } from "./Sync";
import { periodTotal, searchTasks } from "@/lib/taskTools";
import { reportRange } from "@/lib/time";
import type { TaskGroup } from "@/lib/timerGroups";

function duration(ms: number) {
  const sec = Math.floor(ms / 1000);
  return [Math.floor(sec/3600), Math.floor(sec/60)%60, sec%60].map(v => String(v).padStart(2,"0")).join(":");
}

export function TimeSummary({entries}: {entries: TaskGroup[]}) {
  const zone = useZone();
  const {snapshot, timer, ready} = useSync();
  const [tick, setTick] = useState(() => performance.now());
  useEffect(() => {
    const update = () => setTick(performance.now());
    const id = window.setInterval(update, timer?.running_since ? 1000 : 15000);
    document.addEventListener("visibilitychange",update);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange",update); };
  }, [timer?.running_since]);
  const now = snapshot ? Date.parse(snapshot.server_now) + Math.max(0,tick-snapshot.receivedAt) : Date.now();
  const day = new TZDate(now,zone).toISOString().slice(0,10);
  const totals = useMemo(() => {
    const noon = new Date(day + "T12:00:00Z");
    const local = new TZDate(noon.getUTCFullYear(),noon.getUTCMonth(),noon.getUTCDate(),12,0,zone);
    return (["today","week"] as const).map(period => {
      const range = reportRange(period,"","",local,zone)!;
      const start = range.from.getTime(), end = range.to.getTime()+1;
      let saved = 0;
      for (const group of entries) for (const s of group.sessions) {
        const time = Date.parse(s.start_time);
        if (time >= start && time < end) saved += s.duration_ms ?? 0;
      }
      return {saved,start,end};
    });
  }, [day,zone,entries]);
  return <section aria-label="Resumen de tiempo" className="max-w-3xl mx-auto mb-5 grid grid-cols-2 gap-3">
    {totals.map(({saved,start,end},i) => <div key={i} className="rounded-xl border bg-card p-3 sm:p-5">
      <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
        {i ? <CalendarDays size={16}/> : <Clock size={16}/>}{i ? "Esta semana" : "Hoy"}
      </div>
      <p className="mt-2 font-mono text-[clamp(1rem,5vw,1.75rem)] font-semibold tabular-nums">
        {duration(periodTotal(saved,start,end,now,timer))}
      </p>
    </div>)}
    <p className="col-span-2 text-xs text-muted-foreground">Desde el lunes · {zone} · {!ready ? "Pendiente de sincronización" : timer ? "Incluye el tiempo activo y pendiente de guardar" : "Tiempo guardado"}</p>
  </section>;
}

export function TaskSearch({entries,projects,children}: {
  entries: TaskGroup[];
  projects: {id:string;name:string;clients?:{name:string}|null}[];
  children: (visible: TaskGroup[]) => ReactNode;
}) {
  const zone = useZone();
  const [text,setText] = useState("");
  const [project,setProject] = useState("");
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  const [limit,setLimit] = useState(20);
  const filtering = !!(text.trim() || project || from || to);
  const matches = useMemo(() => filtering ? searchTasks(entries,projects,text,project,from,to,zone) : entries,
    [entries,projects,text,project,from,to,zone,filtering]);
  const field = "w-full min-w-0 max-w-full rounded-lg border bg-background px-2 py-2 text-base";
  return <>
    <h2 className="mb-3 text-xl font-semibold">{filtering ? "Resultados" : "Tareas recientes"} · {matches.length}</h2>
    <div className="mb-4 rounded-xl border bg-card p-3 space-y-3" onChange={() => setLimit(20)}>
      <label className="flex items-center gap-2"><Search size={18} className="shrink-0 text-muted-foreground"/>
        <input type="search" aria-label="Buscar tareas, proyectos o clientes" placeholder="Tarea, proyecto o cliente" value={text}
          onChange={e=>setText(e.target.value)} className="min-w-0 flex-1 py-2 bg-transparent"/>
      </label>
      <details>
        <summary className="cursor-pointer text-sm text-primary py-1">Proyecto y fechas</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <label className="min-w-0 text-sm">Proyecto<select className={field} value={project} onChange={e=>setProject(e.target.value)}>
            <option value="">Todos</option><option value="none">Sin proyecto</option>
            {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
          <label className="min-w-0 text-sm">Desde<input type="date" className={field} value={from} onChange={e=>setFrom(e.target.value)}/></label>
          <label className="min-w-0 text-sm">Hasta<input type="date" className={field} value={to} onChange={e=>setTo(e.target.value)}/></label>
        </div>
      </details>
      {filtering && <button className="text-sm text-primary" onClick={()=>{setText("");setFrom("");setTo("");setProject("");setLimit(20);}}>Limpiar filtros</button>}
      {(from || to) && <p className="text-xs text-muted-foreground">Las fechas filtran tareas. El tiempo de cada tarjeta incluye todas sus sesiones.</p>}
    </div>
    {from && to && from>to ? <p role="alert">Revisa el orden de las fechas.</p> :
      filtering && !matches.length ? <p>Sin coincidencias.</p> : children(matches.slice(0,limit))}
    {matches.length>limit && <button className="w-full mt-4 py-3 border rounded-xl" onClick={()=>setLimit(limit+20)}>Ver más tareas</button>}
  </>;
}
