"use client";
import Link from "next/link";
import { useZone } from "./Preferences";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { money, parseRate } from "@/lib/billing";
import { hours, level, quote, type Job } from "@/lib/budget";

type Usage = {project_id:string; ms:number; cents:number};
const field="block w-full min-w-0 bg-background rounded-lg border p-2 text-base";
const button="rounded-lg border p-3 disabled:opacity-50";
function Meter({title,used,limit,format}:{title:string;used:number;limit:number;format:(n:number)=>string}){
  const warning=level(used,limit);
  const pct=Math.floor(100*used/limit);
  return <div className="space-y-2">
    <div className="flex flex-wrap justify-between gap-1"><strong>{title} · {pct}%</strong>
      <span className="font-semibold">{warning}</span></div>
    <div className="rounded-full bg-muted overflow-hidden h-2.5">
      <div className={used>=limit?"h-full bg-red-500":warning?"h-full bg-amber-500":"h-full bg-primary"} style={{width:Math.min(100,pct)+"%"}}/>
    </div>
    <p>{format(used)} de {format(limit)} · {used>limit?"Exceso":"Restante"} {format(Math.abs(limit-used))}</p>
  </div>;
}
export default function Budgets({projects,reload}:{projects:Job[];reload:()=>Promise<void>}){
  const [id,setId]=useState("");
  const [usage,setUsage]=useState<Usage[]>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    let live=true;
    setUsage(undefined);
    createClient().rpc("project_usage").then(({data,error})=>{
      if(live){setError(!!error);setUsage(data??[]);}
    });
    return ()=>{live=false;};
  },[projects]);
  const p=projects.find(x=>x.id===id)??projects[0];
  if(!p) return null;
  const totals=new Map(usage?.map(x=>[x.project_id,x]));
  const warnings=projects.map(x=>{
    const u=totals.get(x.id);
    const cap=quote(x);
    const notices=[cap && u && level(u.cents,cap) ? "Importe " + level(u.cents,cap) : "", x.hour_units && u && level(u.ms,x.hour_units*36000) ? "Tiempo " + level(u.ms,x.hour_units*36000) : ""].filter(Boolean);
    return notices.length?<button key={x.id} className="block text-left py-2 underline" onClick={()=>setId(x.id)}>{x.name} · {notices.join(" / ")}</button>:null;
  });
  return <section className="bg-card rounded-2xl border p-4 sm:p-6 space-y-4 text-sm break-words">
    <h2 className="text-xl font-semibold">Presupuestos y cobros</h2>
    {warnings.some(Boolean)&&<div className="rounded-lg border border-amber-500 p-3">{warnings}</div>}
    <select aria-label="Proyecto del presupuesto" className={field} value={p.id} onChange={e=>setId(e.target.value)}>
      {projects.map(x=><option key={x.id} value={x.id}>{x.name} · {x.clients?.name||"Sin cliente"}</option>)}
    </select>
    {error?<p role="alert">No se pudo consultar el consumo. Recarga la página.</p>:!usage?<p>Cargando…</p>:
      <Editor key={JSON.stringify(p)} p={p} ms={totals.get(p.id)?.ms??0} cents={totals.get(p.id)?.cents??0} reload={reload}/>}
  </section>;
}
function Editor({p,ms,cents,reload}:{p:Job;ms:number;cents:number;reload:()=>Promise<void>}){
  const cap=quote(p);
  const [busy,setBusy]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [msg,setMsg]=useState("");
  const [fixed,setFixed]=useState(!!p.fixed_cents);
  const zone=useZone();
  const [english,setEnglish]=useState(false);
  useEffect(()=>{
    try {setEnglish(localStorage.getItem("tracker.pdfLanguage")==="en");} catch {}
  },[]);
  async function clearBudget(){
    if(!window.confirm("¿Eliminar el presupuesto de «"+p.name+"»? Se borrarán el precio acordado, el límite y la descripción. Se conservarán el proyecto, la tarifa, las horas y los cobros. No se puede deshacer."))return;
    setBusy(true);
    try {
      let q=createClient().from("projects").update({fixed_cents:null,hour_units:null,scope_text:null})
        .eq("id",p.id).is("trash_id",null);
      for(const k of ["fixed_cents","hour_units","scope_text"] as const)
        q=p[k]==null?q.is(k,null):q.eq(k,p[k]);
      const {error}=await q.select("id").single();
      if(error)throw error;
      await reload();
    } catch {setMsg("No se pudo eliminar. Recarga para comprobar si ha cambiado.");}
    finally {setBusy(false);}
  }
  async function download(kind:"report"|"quote"|"proforma"){
    setBusy(true);setMsg("");
    try{await (await import("./ProjectPDF")).download(p,kind,english,zone==="auto"?undefined:zone||undefined);}
    catch{setMsg("No se pudo generar el PDF. Revisa tu conexión e inténtalo de nuevo.");}
    finally{setBusy(false);}
  }
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">
      {[["Presupuesto",cap===null?"Sin definir":money(cap)],["Trabajo estimado",money(cents)],["Recibido",money(p.received_cents??0)]].map(([k,v])=>
        <div key={k} className="bg-muted p-3 rounded-xl"><div>{k}</div><strong className="text-lg">{v}</strong></div>)}
    </div>
    {cap!==null&&cap>0&&<Meter title="Importe" used={cents} limit={cap} format={money}/>}
    {!!p.hour_units&&<Meter title="Tiempo" used={ms} limit={p.hour_units*36000} format={hours}/>}
    <p className="text-muted-foreground">El tiempo incluye todas las horas finalizadas. El importe solo suma las facturables. Los cobros se introducen a mano.</p>
    <form className="grid gap-3 sm:grid-cols-2" onChange={()=>{setDirty(true);setMsg("");}} onSubmit={async e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const read=(k:string)=>String(data.get(k)??"").trim();
      const values={fixed_cents:fixed?parseRate(read("fixed")):null,hour_units:parseRate(read("hours")),
        received_cents:parseRate(read("paid")),scope_text:read("scope")||null};
      if((fixed&&!values.fixed_cents)||(read("hours")&&!values.hour_units)||
        (read("paid")&&!values.received_cents&&!/^0([.,]00?)?$/.test(read("paid")))){
        setMsg("Revisa los importes y horas. Usa hasta dos decimales y deja vacíos los límites que no necesites.");return;
      }
      setBusy(true);
      let q=createClient().from("projects").update(values).eq("id",p.id).is("trash_id",null);
      for(const k of Object.keys(values) as (keyof typeof values)[]) q=p[k]==null?q.is(k,null):q.eq(k,p[k]);
      const {error}=await q.select("id").single();
      if(error)setMsg("No se pudo guardar. Recarga para revisar posibles cambios.");
      else{setDirty(false);setMsg("Guardado");await reload();}
      setBusy(false);
    }}>
      <label>Modalidad<select className={field} value={fixed?"fixed":"hours"} onChange={e=>setFixed(e.target.value==="fixed")}>
        <option value="hours">Por horas</option><option value="fixed">Precio cerrado</option></select></label>
      {fixed?<label>Precio acordado (€)<input className={field} name="fixed" inputMode="decimal" defaultValue={(p.fixed_cents||0)/100||""}/></label>:
        <p className="self-center">{p.rate_cents?money(p.rate_cents)+"/h × límite de horas":"Configura la tarifa en la tabla de proyectos para estimar el importe."}</p>}
      <label>Límite de horas (decimal)<input className={field} name="hours" inputMode="decimal" defaultValue={(p.hour_units||0)/100||""}/></label>
      <label>Total recibido (€)<input className={field} name="paid" inputMode="decimal" defaultValue={(p.received_cents||0)/100||""}/></label>
      <label className="sm:col-span-2">Servicios incluidos en el presupuesto<textarea className={field} name="scope" rows={3} maxLength={1000} defaultValue={p.scope_text??""}/></label>
      <button disabled={busy} className={button+" bg-primary text-primary-foreground"}>Guardar presupuesto</button>
      {(p.fixed_cents||p.hour_units||p.scope_text)&&
        <button type="button" disabled={busy||dirty} className={button+" text-red-500"} onClick={clearBudget}>Eliminar presupuesto</button>}
    </form>
    <p>Este límite es interno. Para guardar una propuesta numerada, abre <Link className="underline text-primary" href={"/documents?project="+p.id}>Documents</Link>. Las descargas rápidas de aquí no se archivan.</p>
    <label className="block">Idioma de los PDF
      <select className={field} value={english?"en":"es"} onChange={e=>{
        setEnglish(e.target.value==="en");
        try {localStorage.setItem("tracker.pdfLanguage",e.target.value);} catch {}
      }}>
        <option value="es">Español</option><option value="en">English</option>
      </select>
    </label>
    <p className="text-muted-foreground">Los textos que escribas no se traducen. La proforma usa el total presupuestado en euros, sin descontar cobros. No es una factura fiscal.</p>
    <div className="flex flex-wrap gap-2">
      <button disabled={busy||dirty||!cap} className={button} onClick={()=>download("quote")}>Presupuesto PDF</button>
      <button disabled={busy||dirty||!cap} className={button} onClick={()=>download("proforma")}>Factura proforma PDF</button>
      <button disabled={busy||dirty} className={button} onClick={()=>download("report")}>Informe PDF · todo el proyecto</button>
    </div>
    <p role="status">{msg||(dirty?"Guarda los cambios antes de descargar.":busy?"Procesando…":"")}</p>
  </div>;
}
