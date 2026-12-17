"use client";

import { useRef, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { money, parseRate } from "@/lib/billing";

type Props = {
  table: "projects" | "time_entries";
  id: string;
  label: string;
  rate: number | null;
  saved: (rate: number | null) => void;
};

export default function RateEditor({table, id, label, rate, saved}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState("");
  const [billable, setBillable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    const next = billable ? parseRate(value) : null;
    if (billable && !next) return setError("Indica una tarifa positiva con hasta dos decimales.");
    setBusy(true);
    try {
      let q = createClient().from(table).update({rate_cents:next}).eq("id",id).is("trash_id",null);
      q = rate == null ? q.is("rate_cents",null) : q.eq("rate_cents",rate);
      const result = await q.select("id").single();
      if (result.error) throw result.error;
      saved(next);
      dialog.current?.close();
    } catch {
      setError("No se pudo guardar. Recarga para comprobar la tarifa actual.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="financial">
    <button className="block min-h-11 text-sm font-medium text-primary underline underline-offset-4"
      aria-label={"Editar tarifa de " + label} onClick={() => {
        setValue(rate ? (rate / 100).toFixed(2).replace(".",",") : "");
        setBillable(!!rate);
        setError("");
        dialog.current?.showModal();
      }}>{rate ? money(rate) + "/h" : "No facturable"}</button>
    <dialog ref={dialog} aria-label="Tarifa por hora" onCancel={e => { if (busy) e.preventDefault(); }}
      className="financial m-auto w-[min(90vw,24rem)] rounded-2xl border bg-card p-5 text-left text-sm font-normal font-sans whitespace-normal text-foreground backdrop:bg-black/60">
      <form className="space-y-4" onSubmit={e => {e.preventDefault(); void save();}}>
        <h3 className="text-lg font-semibold break-words">{label}</h3>
        <p className="text-muted-foreground">{table === "projects"
          ? "Se aplica a los registros nuevos al guardarlos. Los anteriores mantienen su tarifa."
          : "Solo se modificará este registro."}</p>
        <label className="flex items-center gap-2"><input type="checkbox" checked={billable}
          onChange={e => setBillable(e.target.checked)} />Facturable</label>
        {billable && <label className="block">Euros por hora
          <input inputMode="decimal" className="mt-2 w-full rounded-lg border bg-background p-3 text-base"
            required value={value} placeholder="35,00" onChange={e => setValue(e.target.value)} />
        </label>}
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-3">
          <button disabled={busy} type="button" onClick={() => dialog.current?.close()}>Cancelar</button>
          <button disabled={busy} className="rounded-lg bg-primary px-4 py-3 text-primary-foreground">Guardar</button>
        </div>
      </form>
    </dialog>
  </div>;
}
