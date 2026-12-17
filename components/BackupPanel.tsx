"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Preview = { token: string; clients: number; projects: number; entries: number; warnings: number; skipped: number };

export default function BackupPanel() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<{ file: File; result: Preview } | null>(null);
  const button = "rounded-lg bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50";

  async function run(file?: File, confirmation?: string) {
    setBusy(true);
    setMessage("");
    setPending(null);
    try {
      const db = createClient();
      if (!file) {
        const { data, error } = await db.rpc("tracker_snapshot");
        if (error) throw error;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
        link.download = "tracker-" + new Date().toISOString().replaceAll(":", "-") + ".json";
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        setMessage("Comprueba que has guardado el archivo en un lugar seguro.");
      } else {
        const payload = JSON.parse(await file.text());
        const { data, error } = await db.rpc("tracker_recover", { payload, confirmation: confirmation ?? null });
        if (error) throw error;
        if (confirmation) {
          setMessage("Recuperados · Clientes " + data.clients + " · Proyectos " + data.projects + " · Registros " + data.entries);
          router.refresh();
        } else setPending({ file, result: data });
      }
    } catch (error) {
      setMessage(error instanceof SyntaxError ? "JSON inválido" :
        (error as {code?: string})?.code === "P0001" ? (error as {message:string}).message :
        "No se pudo completar la operación. Comprueba la conexión y vuelve a revisar la copia.");
    } finally {
      setBusy(false);
    }
  }
  const p = pending?.result;
  return <Card>
    <CardHeader><CardTitle>Copia de seguridad</CardTitle></CardHeader>
    <CardContent className="space-y-4 text-sm">
      <p>Detén el cronómetro primero. El JSON incluye clientes, proyectos y registros finalizados de tu cuenta. Excluye papelera y preferencias. Contiene datos sin cifrar.</p>
      <button className={button} disabled={busy} onClick={() => run()}>Descargar JSON</button>
      <label className="block">Revisar copia para restaurar
        <input className="mt-2 block w-full min-w-0 file:mr-2 file:rounded-lg file:bg-muted file:p-3 file:text-foreground"
          type="file" accept=".json,application/json" disabled={busy} onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void run(file);
          }} />
      </label>
      <div role="status">{busy ? "Procesando…" : message}</div>
      {pending && p && <div className="space-y-3 rounded-xl border p-3">
        <strong className="break-all">Vista previa · {pending.file.name}</strong>
        <p>Se añadirán {p.clients} clientes, {p.projects} proyectos y {p.entries} registros.</p>
        <p>Omitidos · {p.skipped} por existir, estar en papelera o faltar el cliente o proyecto. Se conservarán los datos actuales.</p>
        {p.warnings > 0 && <p role="alert" className="font-semibold">Posible solapamiento en {p.warnings} registros. Los intervalos pueden incluir pausas. Si continúas, sus horas se sumarán.</p>}
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={!p.clients && !p.projects && !p.entries}
            onClick={() => run(pending.file, p.token)}>Confirmar restauración</button>
          <button className="p-3" onClick={() => setPending(null)}>Cancelar</button>
        </div>
      </div>}
    </CardContent>
  </Card>;
}
