"use client";
import { groupInvoiceLines } from "@/lib/invoices";
import { duration } from "@/lib/reportTasks";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { profile } from "@/components/BusinessProfile";
import { useZone } from "@/components/Preferences";
import { money, parseRate, amount } from "@/lib/billing";
import { quote } from "@/lib/budget";
import {
  balance,
  state,
  totals,
  type Body,
  type Invoice,
  type Line,
} from "@/lib/invoices";

const btn = "rounded-lg border px-3 py-2 min-h-11 disabled:opacity-50";
const main = btn + " bg-primary text-primary-foreground";
const input = btn + " block bg-background w-full min-w-0";
const card = "rounded-2xl bg-card border p-4 space-y-4 break-words";
type Project = { id: string; name: string; clients: { name: string } | null };
type SavedClient = { id: string; name: string; email: string | null };

function ClientPicker({ onPick }: { onPick: (name: string) => void }) {
  const [clients, setClients] = useState<SavedClient[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let active = true;
    async function fetchClients() {
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error();
      const rows: SavedClient[] = [];
      while (active) {
        const { data, error } = await db.from("clients")
          .select("id,name,email")
          .eq("user_id", user.id)
          .is("trash_id", null)
          .order("name")
          .order("id")
          .range(rows.length, rows.length + 499);
        if (error) throw error;
        if (!data.length) break;
        rows.push(...data);
        if (data.length < 500) break;
      }
      if (active) {
        setClients(rows);
        setStatus("ready");
      }
    }
    fetchClients().catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, []);

  if (status === "error") return (
    <p role="status">No se pudo cargar la lista. Puedes escribir el nombre manualmente.</p>
  );
  if (status === "ready" && !clients.length) return null;
  return (
    <label className="block min-w-0">
      Clientes guardados
      <select
        className={input}
        disabled={status === "loading"}
        value=""
        onChange={e => {
          const client = clients.find(c => c.id === e.target.value);
          if (client) onPick(client.name);
        }}
      >
        <option value="" disabled>
          {status === "loading" ? "Cargando…" : "Seleccionar para rellenar el nombre"}
        </option>
        {clients.map(c => (
          <option key={c.id} value={c.id}>{c.name}{c.email ? " · " + c.email : ""}</option>
        ))}
      </select>
    </label>
  );
}

export default function Invoices() {
  const db = createClient(),
    zone = useZone();
  const [rows, list] = useState<Invoice[]>([]),
    [busy, wait] = useState(true),
    [msg, say] = useState("");
  const [edit, set] = useState<Body>(),
    [original, select] = useState<Invoice>();
  const [projects, options] = useState<Project[]>([]),
    [sessions, choices] = useState<Line[]>([]);
  const [now, clock] = useState(new Date());
  const [month,setMonth] = useState("");
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(
    now,
  );
  const s = balance(rows, today);
  async function run(fn: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(
        e instanceof Error
          ? e.message
          : "No se pudo completar. Recarga para comprobar los cambios.",
      );
    } finally {
      wait(false);
    }
  }
  async function load() {
    const data: Invoice[] = [];
    for (;;) {
      const res = await db
        .from("invoices")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(data.length, data.length + 499);
      if (res.error) throw res.error;
      if (!res.data.length) break;
      data.push(...res.data);
    }
    list(data);
  }
  function open(body: Body, r?: Invoice) {
    setMonth("");
    set(body);
    select(r);
    choices([]);
    say("");
  }
  async function create(source?: string) {
    const body: Body = {
      client: "",
      issuer: "",
      recipient: "",
      tax: 0,
      issued: today,
      due: today,
      lines: [],
      english: false,
      owner: await profile(),
    };
    try {
      body.english = localStorage.getItem("tracker.pdfLanguage") === "en";
    } catch {}
    if (source) {
      const { data, error } = await db
        .from("commercial_documents")
        .select("*")
        .eq("number", source)
        .eq("trashed", false)
        .single();
      if (error || !(data.kind === "proforma" || data.status === "accepted"))
        throw Error("Origen no disponible");
      const { job, english } = data.snapshot;
      body.source = source;
      body.english = english;
      body.client = job.clients?.name || "";
      body.lines = [{ title: job.scope_text || job.name, cents: quote(job)! }];
    }
    open(body);
  }
  useEffect(() => {
    const timer = setInterval(() => clock(new Date()), 60000);
    void run(async () => {
      await load();
      const { data, error } = await db
        .from("projects")
        .select("id,name,clients(name)")
        .is("trash_id", null)
        .order("name")
        .overrideTypes<Project[], { merge: false }>();
      if (error) throw error;
      options(data);
      const source = new URLSearchParams(location.search).get("source");
      if (source) {
        await create(source);
        window.history.replaceState(null, "", "/documents/invoices");
      }
    });
    return () => clearInterval(timer);
  }, []);
  async function action(op: string, r?: Invoice, payload: unknown = {}) {
    if(op==="save"){
      const pending = new FormData(document.getElementById("service-line") as HTMLFormElement);
      if(pending.get("title") || pending.get("price")) throw Error("Pulsa Añadir o vacía el servicio pendiente antes de guardar.");
    }
    const { error } = await db.rpc("invoice_action", {
      op,
      target: r?.id ?? null,
      expected: r?.version ?? null,
      payload,
    });
    if (error)
      throw Error(
        error.code === "P0001"
          ? error.message
          : "No se pudo guardar. Recarga la página y revisa los datos.",
      );
    set(undefined);
    await load();
  }
  async function importTime(id: string) {
    choices([]);
    if (!edit || !id) return;
    const client = projects.find(p=>p.id===id)?.clients?.name;
    if(client && edit.client && client.trim()!==edit.client.trim() &&
       !confirm("El proyecto pertenece a "+client+" y la factura es para "+edit.client+". ¿Continuar?")) return;
    const reserved = new Set(
      rows
        .filter((r) => r.status !== "cancelled" && r.id !== original?.id)
        .flatMap((r) => r.body.lines.map((l) => l.entry)),
    );
    const lines: Line[] = [];
    for (let offset = 0; ;) {
      const { data, error } = await db
        .from("time_entries")
        .select("id,task,start_time,duration_ms,rate_cents")
        .eq("project_id", id)
        .is("trash_id", null)
        .gt("rate_cents", 0)
        .gt("duration_ms", 0)
        .order("start_time", { ascending: false })
        .order("id")
        .range(offset, offset + 499);
      if (error) throw error;
      if (!data.length) break;
      offset += data.length;
      for (const x of data)
        if (!reserved.has(x.id) && amount(x) > 0)
          lines.push({
            entry: x.id,
            title: x.task || "—",
            projectId: id,
            month: new Date(x.start_time).toLocaleDateString("sv-SE", {timeZone:zone}).slice(0,7),
            cents: amount(x),
            ms: x.duration_ms,
            rate: x.rate_cents,
          });
    }
    choices(lines);
    if (!lines.length) say("Sin sesiones facturables disponibles.");
    if (!edit.client)
      set({
        ...edit,
        client: projects.find((p) => p.id === id)?.clients?.name || "",
      });
  }
  const patch = (values: Partial<Body>) => edit && set({ ...edit, ...values });
  const used = new Set(edit?.lines.map(l=>l.entry));
  const available = sessions.filter(l=>!used.has(l.entry) && (!month || month===l.month));
  const sum = edit && totals(edit.lines, edit.tax);
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <Link href="/documents" className="text-primary">
        ← Documents
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Facturas</h1>
        {!edit && (
          <button
            disabled={busy}
            className={main}
            onClick={() => run(() => create())}
          >
            + Nueva factura
          </button>
        )}
      </div>
      {msg && (
        <p role="alert" className="p-3 border rounded-lg">
          {msg}
        </p>
      )}
      {busy && <p role="status">Procesando…</p>}
      {edit && sum ? (
        <fieldset disabled={busy} className={card}>
          <h2 className="font-bold">
            Borrador · EUR {edit.source && " · " + edit.source}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <ClientPicker onPick={client => patch({ client })} />
            <label className="block min-w-0">
              Nombre en la factura
              <input
                className={input}
                placeholder="Escribe o selecciona un cliente"
                value={edit.client}
                onChange={(e) => patch({ client: e.target.value })}
              />
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <label>
              Emisión
              <input
                className={input}
                type="date"
                value={edit.issued}
                onChange={(e) => patch({ issued: e.target.value })}
              />
            </label>
            <label>
              Vencimiento
              <input
                className={input}
                type="date"
                value={edit.due}
                min={edit.issued}
                onChange={(e) => patch({ due: e.target.value })}
              />
            </label>
            <label>
              Idioma del PDF
              <select
                className={input}
                value={edit.english ? "en" : "es"}
                onChange={(e) => patch({ english: e.target.value === "en" })}
              >
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>
              Impuesto opcional (%)
              <input
                className={input}
                type="number"
                step="0.01"
                min="0"
                max="100"
                defaultValue={edit.tax / 100}
                onChange={(e) =>
                  patch({ tax: Math.round(Number(e.target.value) * 100) })
                }
              />
            </label>
          </div>
          <details>
            <summary>Datos fiscales opcionales</summary>
            <label>
              Emisor
              <textarea
                className={input}
                value={edit.issuer}
                onChange={(e) => patch({ issuer: e.target.value })}
              />
            </label>
            <label>
              Cliente
              <textarea
                className={input}
                value={edit.recipient}
                onChange={(e) => patch({ recipient: e.target.value })}
              />
            </label>
          </details>
          <h3 className="font-semibold">Servicios</h3>
          {groupInvoiceLines(edit.lines).map((l, i) => (
            <div className="flex gap-2 items-center flex-wrap" key={i}>
              <input
                aria-label="Servicio"
                className={input + " flex-1 basis-48"}
                value={l.title}
                onChange={(e) =>
                  patch({
                    lines: edit.lines.map((a, j) =>
                      l.indices.includes(j) ? { ...a, title: e.target.value } : a,
                    ),
                  })
                }
              />
              <span>{l.ms ? duration(l.ms)+" · " : ""}{money(l.cents)}</span>
              <button
                className={btn}
                onClick={() =>
                  patch({ lines: edit.lines.filter((_, j) => !l.indices.includes(j)) })
                }
              >
                Quitar
              </button>
            </div>
          ))}
          <form id="service-line"
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const cents = parseRate(String(f.get("price")));
              const title = String(f.get("title")).trim();
              if (!cents || !title)
                return say("Indica servicio e importe positivo.");
              patch({ lines: [...edit.lines, { title, cents }] });
              e.currentTarget.reset();
              say("");
            }}
          >
            <input
              name="title"
              placeholder="Servicio manual"
              className={input + " flex-1 basis-48"}
              required
            />
            <input
              name="price"
              placeholder="Importe €"
              inputMode="decimal"
              className={input + " flex-1 basis-28"}
              required
            />
            <button className={btn}>Añadir</button>
          </form>
          <label className="block">
            Importar horas facturables
            <select
              className={input}
              onChange={(e) => {
                const id = e.target.value;
                void run(() => importTime(id));
              }}
            >
              <option value="">Seleccionar proyecto</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.clients?.name}
                </option>
              ))}
            </select>
          </label>
          {sessions.length > 0 && (
            <div className="space-y-2">
              <label className="block">Mes (vacío para todos)
                <input type="month" className={input} value={month} onChange={e=>setMonth(e.target.value)} />
              </label>
              {available.length ? <button type="button" className={btn}
                onClick={()=>patch({lines:[...edit.lines,...available]})}>
                Añadir todas las tareas {month || "(todos los meses)"}
              </button> : <p>Sin tareas disponibles para esta selección.</p>}
              <div className="max-h-56 overflow-auto">
                {groupInvoiceLines(available).map(l=>(
                  <button type="button" key={l.lines[0].entry}
                    className={btn+" block w-full text-left"}
                    onClick={()=>patch({lines:[...edit.lines,...l.lines]})}>
                    + {l.title} · {duration(l.ms)} · {money(l.cents)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p>
            Base {money(sum.base)} · Impuesto {money(sum.extra)} ·{" "}
            <strong>Total {money(sum.total)}</strong>
          </p>
          <p className="text-sm">
            Solo se guardan las líneas añadidas. El importe de origen ya está
            incluido si vienes de un presupuesto o proforma.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              className={main}
              onClick={() =>
                run(async () => {
                  if (
                    !edit.issued ||
                    !edit.due ||
                    edit.due < edit.issued ||
                    !edit.lines.length ||
                    edit.tax < 0 ||
                    edit.tax > 10000
                  )
                    throw Error("Revisa fechas, servicios e impuesto.");
                  await action("save", original, edit);
                })
              }
            >
              Guardar borrador
            </button>
            <button
              className={btn}
              onClick={() => {
                set(undefined);
                say("");
              }}
            >
              Volver sin guardar
            </button>
          </div>
        </fieldset>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["Facturado", s.issued],
              ["Cobrado", s.paid],
              ["Pendiente", s.pending],
              ["Vencido", s.overdue],
            ].map(([k, v]) => (
              <div key={k} className={card}>
                {k}
                <strong className="block text-xl">{money(Number(v))}</strong>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Solo facturas emitidas. Vencido forma parte de pendiente. Los cobros
            de Projects son independientes. No se envían correos.
          </p>
          {rows.map((r) => (
            <fieldset disabled={busy} key={r.id} className={card}>
              <strong>
                {r.number || "Borrador"} · {r.body.client} · {money(r.total)}
              </strong>
              <p>
                {state(r, today)} · Vence {r.body.due} {r.body.source}{" "}
                {r.status === "sent" &&
                  " · Pendiente " + money(r.total - r.paid)}
              </p>
              <details>
                <summary>Servicios y pagos</summary>
                {groupInvoiceLines(r.body.lines).map((l, i) => (
                  <p key={i}>
                    {l.title} · {l.ms ? duration(l.ms)+" · " : ""}{money(l.cents)}
                  </p>
                ))}
                {r.payments.map((p, i) => (
                  <p key={i}>
                    Pago · {p.day} · {money(p.cents)}
                  </p>
                ))}
              </details>
              <div className="flex flex-wrap gap-2">
                {r.status === "draft" && (
                  <>
                    <button className={btn} onClick={() => open(r.body, r)}>
                      Editar
                    </button>
                    <button
                      className={main}
                      onClick={() => {
                        if (
                          confirm(
                            "¿Emitir y marcar como enviada? Se asignará número y se bloqueará la edición. Debes enviar el PDF tú mismo.",
                          )
                        )
                          void run(() => action("issue", r));
                      }}
                    >
                      Emitir y marcar enviada
                    </button>
                  </>
                )}
                {["es", "en"].map((lang) => (
                  <button
                    key={lang}
                    className={btn}
                    onClick={() =>
                      run(async () => {
                        await (
                          await import("@/components/InvoicePDF")
                        ).downloadInvoice(r, lang === "en");
                      })
                    }
                  >
                    PDF {lang.toUpperCase()}
                  </button>
                ))}
                {r.status !== "cancelled" && !r.paid && (
                  <button
                    className={btn}
                    onClick={() => {
                      if (
                        confirm(
                          "¿Cancelar definitivamente? Se liberarán las sesiones.",
                        )
                      )
                        void run(() => action("cancel", r));
                    }}
                  >
                    Cancelar factura
                  </button>
                )}
              </div>
              {r.status === "sent" && r.paid < r.total && (
                <form
                  className="flex gap-2 flex-wrap"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const cents = parseRate(String(f.get("price")));
                    const day = String(f.get("day"));
                    if (!cents || cents > r.total - r.paid)
                      return say("Importe no válido.");
                    if (
                      confirm(
                        "¿Registrar " +
                          money(cents) +
                          " el " +
                          day +
                          "? Este pago no se puede deshacer.",
                      )
                    ) {
                      e.currentTarget.reset();
                      void run(() => action("pay", r, { cents, day }));
                    }
                  }}
                >
                  <input
                    aria-label="Fecha de pago"
                    name="day"
                    required
                    type="date"
                    defaultValue={today}
                    max={today}
                    className={btn + " bg-background min-w-0"}
                  />
                  <input
                    name="price"
                    required
                    inputMode="decimal"
                    placeholder="Pago €"
                    className={btn + " bg-background min-w-0"}
                  />
                  <button className={main}>Registrar pago</button>
                </form>
              )}
            </fieldset>
          ))}
        </>
      )}
    </div>
  );
}
