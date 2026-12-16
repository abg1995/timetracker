"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, RotateCcw } from "lucide-react";
import { changeTrash } from "@/app/actions";
import { useZone } from "@/components/Preferences";
import { Button } from "@/components/ui/button";

const labels = {clients:"Cliente",projects:"Proyecto",task:"Tarea",time_entries:"Sesión"};
export type Batch = {id:string;kind:keyof typeof labels;label:string;deleted_at:string};

export default function TrashList({rows}: {rows:Batch[]}) {
  const zone=useZone();
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function run(action:"purge"|"restore",items:Batch[]) {
    if (action==="purge" && prompt("Se eliminarán definitivamente los elementos seleccionados y los registros que se movieron con ellos. Escribe BORRAR para confirmar.")!=="BORRAR") return;
    setBusy(true);
    setMessage("");
    try {
      for (const item of items) {
        const result = await changeTrash(action,item.id);
        if (result.error) { setMessage(result.error); return; }
      }
      setMessage(action==="restore" ? "Restaurado correctamente" : "Eliminación completada");
    } catch { setMessage("Comprueba tu conexión y revisa la papelera antes de repetir."); }
    finally { router.refresh(); setBusy(false); }
  }
  return <div className="mx-auto max-w-3xl space-y-4">
    <h1 className="flex gap-2 items-center text-3xl font-bold"><Trash2/>Papelera</h1>
    <p className="text-sm text-muted-foreground">Cada elemento incluye los registros que se movieron con él. No hay borrado automático.</p>
    <p role="status">{message}</p>
    {!rows.length && <p className="border bg-card rounded-xl p-6">La papelera está vacía.</p>}
    {rows.map(row=><article key={row.id} className="rounded-xl bg-card border p-4">
      <p className="text-sm text-muted-foreground">{labels[row.kind]} · {new Date(row.deleted_at).toLocaleString("es-ES",{timeZone:zone})}</p>
      <h2 className="mt-1 font-semibold wrap-anywhere">{row.label}</h2>
      <div className="flex flex-wrap gap-2 mt-3">
        <Button disabled={busy} onClick={()=>run("restore",[row])}><RotateCcw/>Restaurar</Button>
        <Button disabled={busy} variant="outline" onClick={()=>run("purge",[row])}>Eliminar definitivamente</Button>
      </div>
    </article>)}
    {rows.length>0 && <Button disabled={busy} variant="outline" onClick={()=>run("purge",rows)}>Vaciar papelera ({rows.length})</Button>}
  </div>;
}
