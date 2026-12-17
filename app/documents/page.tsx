"use client";
import Link from "next/link";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { profile } from "@/components/BusinessProfile";
import { useZone } from "@/components/Preferences";
import { quote, type Job } from "@/lib/budget";
import { money, parseRate } from "@/lib/billing";

type Kind="quote"|"proforma";
type Doc={id:string;number:string;kind:Kind;issued:string;status:string;trashed:boolean;source:string|null;
  snapshot:{job:Job;owner:Awaited<ReturnType<typeof profile>>;english:boolean}};
const btn="rounded-lg border px-3 py-2 min-h-11 disabled:opacity-50";
const field=btn+" block w-full bg-background";
const primary=btn+" bg-primary text-primary-foreground";
const labels={draft:"Borrador",sent:"Enviado",accepted:"Aceptado",rejected:"Rechazado"};

export default function Documents(){
  const [docs,setDocs]=useState<Doc[]>([]);
  const [jobs,setJobs]=useState<Job[]>([]);
  const [tab,setTab]=useState<Kind|"trash">("quote");
  const [draft,setDraft]=useState<{job:Job;kind:Kind;source?:string;english:boolean}>();
  const [busy,setBusy]=useState(true);
  const [msg,setMsg]=useState("");
  const zone=useZone();
  const db=createClient();
  async function run(action:()=>Promise<void>){
    setMsg("");setBusy(true);
    try{await action();}
    catch{setMsg("No se pudo completar la operación. Recarga para revisar los cambios.");}
    finally{setBusy(false);}
  }
  async function load(){
    const rows:Doc[]=[];
    for(;;){
      const {data,error}=await db.from("commercial_documents").select("*").order("created_at",{ascending:false}).order("id").range(rows.length,rows.length+499);
      if(error)throw error;
      if(!data.length)break;
      rows.push(...data);
    }
    setDocs(rows);
  }
  useEffect(()=>{
    void run(async()=>{
      await load();
      const {data,error}=await db.from("projects").select("id,name,fixed_cents,hour_units,scope_text,rate_cents,clients(name)").is("trash_id",null).order("name").overrideTypes<Job[],{merge:false}>();
      if(error)throw error;
      setJobs(data);
      const job=data.find(j=>j.id===new URLSearchParams(location.search).get("project"));
      if(job){start(job);window.history.replaceState(null,"","/documents");}
    });
  },[]);
  function start(job:Job){
    let english=false;
    try{english=localStorage.getItem("tracker.pdfLanguage")==="en";}catch{}
    setDraft({job,kind:"quote",english});
  }
  async function save(f:FormData){
    if(!draft)return;
    const {job,kind,source}=draft;
    const price=parseRate(String(f.get("price")));
    if(!price){setMsg("Introduce un importe positivo con hasta dos decimales.");return;}
    const snapshot={owner:await profile(),english:f.get("lang")==="en",job:{...job,
      fixed_cents:price,received_cents:null,scope_text:String(f.get("scope")||"")}};
    const issued=new Intl.DateTimeFormat("sv-SE",{timeZone:zone}).format(new Date());
    const {error}=await db.from("commercial_documents").insert({kind,issued,snapshot,source:source??null});
    if(error)throw error;
    setDraft(undefined);setTab(kind);await load();
  }
  function update(d:Doc,change:{status?:string;trashed?:boolean}){
    void run(async()=>{
      const {error}=await db.from("commercial_documents").update(change).eq("id",d.id)
        .eq("status",d.status).eq("trashed",d.trashed).select("id").single();
      if(error)throw error;
      await load();
    });
  }
  const visible=docs.filter(d=>tab==="trash"?d.trashed:!d.trashed&&d.kind===tab);
  return <div className="max-w-4xl mx-auto space-y-5">
    <h1 className="text-3xl font-bold">Documents</h1>
    <p className="text-muted-foreground">Guarda propuestas independientes del presupuesto interno. Los estados son manuales. Las proformas no son facturas fiscales.</p>
    {msg&&<p role="alert">{msg}</p>}
    {draft?<form key={draft.job.id} className="rounded-xl border bg-card p-5 space-y-4"
      onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(()=>save(f));}}>
      <h2 className="font-semibold">{draft.kind==="quote"?"Presupuesto":"Proforma"} · {draft.job.name} · {draft.job.clients?.name}</h2>
      {!draft.source&&<label className="block">Proyecto<select className={field} value={draft.job.id}
        onChange={e=>start(jobs.find(j=>j.id===e.target.value)!)}>
        {jobs.map(j=><option key={j.id} value={j.id}>{j.name} · {j.clients?.name}</option>)}</select></label>}
      <label className="block">Servicios<textarea name="scope" className={field} rows={4} maxLength={2000} defaultValue={draft.job.scope_text??""}/></label>
      <label className="block">Precio cerrado (€)<input name="price" className={field} inputMode="decimal" required defaultValue={(quote(draft.job)??0)/100||""}/></label>
      <label className="block">Idioma del PDF<select className={field} name="lang" defaultValue={draft.english?"en":"es"}><option value="es">Español</option><option value="en">English</option></select></label>
      <p>Se guardará un borrador con número nuevo{draft.source?" basado en "+draft.source:""}. No se enviará al cliente.</p>
      <div className="flex gap-2"><button className={primary} disabled={busy}>Guardar</button>
        <button type="button" className={btn} disabled={busy} onClick={()=>setDraft(undefined)}>Cancelar</button></div>
    </form>:<>
      <div className="flex flex-wrap gap-2">
        {(["quote","proforma","trash"] as const).map(k=><button key={k} className={tab===k?primary:btn} onClick={()=>setTab(k)}>
          {k==="quote"?"Presupuestos":k==="proforma"?"Proformas":"Papelera"}</button>)}
        <Link className={btn} href="/documents/invoices">Facturas</Link>
        <button disabled={busy||!jobs.length} className={btn} onClick={()=>start(jobs[0])}>+ Nuevo presupuesto</button>
      </div>
      {busy?<p>Procesando…</p>:!visible.length&&<p>{!jobs.length?"Crea un proyecto para empezar.":tab==="proforma"?"Convierte un presupuesto aceptado en proforma.":"No hay documentos aquí."}</p>}
      {visible.map(d=>{
        const {job,owner,english}=d.snapshot;
        return <article key={d.id} className="rounded-xl border bg-card p-4 space-y-3 break-words">
          <div className="flex flex-wrap justify-between gap-2 font-semibold"><span>{d.number} · {job.name}</span><span>{money(quote(job)??0)}</span></div>
          <p>{job.clients?.name} · {d.issued} · {english?"EN":"ES"} {d.source&&" · Origen "+d.source}</p>
          {job.scope_text&&<details><summary>Servicios</summary><p className="whitespace-pre-wrap">{job.scope_text}</p></details>}
          <fieldset disabled={busy} className="flex flex-wrap gap-2 min-w-0">
            {d.trashed?<button className={btn} onClick={()=>update(d,{trashed:false})}>Restaurar</button>:<>
              <select aria-label={"Estado "+d.number} className={btn+" bg-background"} value={d.status} onChange={e=>update(d,{status:e.target.value})}>
                {Object.entries(labels).slice(0,d.kind==="quote"?4:2).map(([k,v])=><option key={k} value={k}>{v}</option>)}
              </select>
              <button className={btn} onClick={()=>void run(async()=>{await (await import("@/components/ProjectPDF")).download(job,d.kind,english,"UTC",{owner,issued:d.issued,number:d.number});})}>PDF</button>
              <button className={btn} onClick={()=>setDraft({job,english,kind:d.kind,source:d.number})}>Duplicar y editar</button>
              {(d.status==="accepted"||d.kind==="proforma")&&<Link className={btn} href={"/documents/invoices?source="+d.number}>Crear factura</Link>}
              {d.status==="accepted"&&d.kind==="quote"&&<button className={primary} onClick={()=>setDraft({job,english,kind:"proforma",source:d.number})}>Crear proforma</button>}
              <button className={btn} onClick={()=>{if(confirm("¿Mover "+d.number+" a la papelera?"))update(d,{trashed:true});}}>Eliminar</button>
            </>}
          </fieldset>
        </article>;
      })}
    </>}
  </div>;
}
