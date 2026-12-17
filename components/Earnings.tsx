"use client";
import {useEffect,useMemo,useState} from "react";
import {useSync} from "./Sync";
import {useZone} from "./Preferences";
import {reportRange} from "@/lib/time";
import {livePieces,money,periodCents,summarize} from "@/lib/billing";
import type {TaskGroup} from "@/lib/timerGroups";

export function LiveAmount({groups,rate,elapsed}:{groups:TaskGroup[];rate:number|null;elapsed:number}){
  const {timer}=useSync();
  const group=timer?.timer_group_id;
  const previous=useMemo(()=>{
    const task=group&&groups.find(g=>(g.latest.timer_group_id??g.latest.id)===group);
    return task?summarize(task.sessions).cents:0;
  },[group,groups]);
  if(!rate||!timer)return null;
  const now=timer.running_since?Date.parse(timer.running_since)+Math.floor(elapsed-timer.accumulated_ms):0;
  const fresh=livePieces(timer,now,rate).reduce((n,x)=>n+x.cents,0);
  return <div className="financial basis-full text-center sm:text-left text-base font-sans font-medium text-muted-foreground">
    <span className="text-2xl font-semibold text-primary">{money(previous+fresh)}</span>
    <span className="block text-xs">Estimado de la tarea · {money(rate)}/h</span>
  </div>;
}

export function Earnings({saved,rates,pending}:{saved:{start:number;cents:number}[];rates:Record<string,number|null>;pending:number|null}){
  const {snapshot,timer,ready}=useSync();
  const zone=useZone();
  const [tick,setTick]=useState(0);
  useEffect(()=>{
    const update=()=>setTick(performance.now());
    update();
    const id=setInterval(update,timer?.running_since?1000:15000);
    document.addEventListener("visibilitychange",update);
    return ()=>{clearInterval(id);document.removeEventListener("visibilitychange",update)};
  },[timer?.running_since]);
  const now=snapshot?Date.parse(snapshot.server_now)+Math.max(0,Math.floor(tick-snapshot.receivedAt)):Date.now();
  const day=new Intl.DateTimeFormat("sv-SE",{timeZone:zone}).format(now);
  const periods=useMemo(()=> (["today","week","month"] as const).map(filter=>{
    const range=reportRange(filter,"","",new Date(now),zone)!;
    const from=range.from.getTime(),to=range.to.getTime();
    return {from,to,value:periodCents(saved,from,to)};
  }),[saved,zone,day]);
  const live=livePieces(timer,now,rates[timer?.project_id??""]);
  const values=periods.map(p=>ready?p.value+periodCents(live,p.from,p.to):null);
  return <section className="financial space-y-3">
    <h2 className="font-semibold text-lg">Valor del trabajo y cobros</h2>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {[...values,pending].map((value,i)=><div key={i} className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
        <div className="text-muted-foreground text-sm">{["Hoy","Esta semana","Este mes","Pendiente de cobro"][i]}</div>
        <p className={"mt-2 font-semibold tabular-nums text-lg sm:text-2xl wrap-anywhere "+(i===3?"text-foreground":"text-primary")}>
          {value===null?"—":money(value)}
        </p>
      </div>)}
    </div>
    <p className="text-sm text-muted-foreground">Estimaciones por horas, incluido el cronómetro activo. El pendiente suma las facturas emitidas de cualquier fecha.{pending===null?" No se pudo consultar el saldo.":""}</p>
  </section>;
}
