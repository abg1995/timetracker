"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";

const initial = {full_name:"Alejandro Blanco",brand:"Web Design & Booking Systems",email:"",phone:"",website:"",emblem:true};
const labels = {full_name:"Nombre",brand:"Nombre comercial",email:"Correo",phone:"Teléfono",website:"Web"};
export async function profile() {
  const db=createClient();
  const {data:{user}}=await db.auth.getUser();
  if (!user) throw Error();
  const {data,error}=await db.from("business_profiles").select("*").eq("user_id",user.id).maybeSingle();
  if(error) throw error;
  return (data ?? {...initial,user_id:user.id}) as typeof initial & {user_id:string};
}
export default function BusinessProfile(){
  const [info,setInfo]=useState<Awaited<ReturnType<typeof profile>>>();
  const [msg,setMsg]=useState("");
  useEffect(()=>{profile().then(setInfo).catch(()=>setMsg("No se pudo cargar el perfil."));},[]);
  return <Card><CardHeader><CardTitle>Identidad profesional</CardTitle></CardHeader>
    <CardContent>{info && <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e=>{
      e.preventDefault();
      setMsg("Guardando…");
      const {error}=await createClient().from("business_profiles").upsert(info);
      setMsg(error?"Error al guardar":"Perfil guardado");
    }}>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(k=><label key={k}>{labels[k]}
        <input className="block w-full rounded-lg border p-2 bg-background" maxLength={100} type={k==="email"?"email":"text"}
          value={info[k]} onChange={e=>{setInfo({...info,[k]:e.target.value});setMsg("");}}/></label>)}
      <label className="flex items-center gap-2"><input type="checkbox" checked={info.emblem}
        onChange={e=>setInfo({...info,emblem:e.target.checked})}/>Usar emblema en PDF
        <img src="/emblema.webp" alt="" width="50" /></label>
      <p className="text-sm text-muted-foreground">Moneda · EUR. Datos opcionales para los PDF de Projects.</p>
      <button className="bg-primary text-primary-foreground rounded-lg p-3">Guardar perfil</button>
    </form>}<p role="status">{msg}</p></CardContent></Card>;
}
