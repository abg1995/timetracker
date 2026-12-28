import type { profile } from "../components/BusinessProfile";
export type Line = {
  title: string;
  cents: number;
  entry?: string;
  projectId?: string;
  month?: string;
  ms?: number;
  rate?: number;
};
export type Body = {
  owner: Awaited<ReturnType<typeof profile>>;
  client: string;
  issuer: string;
  recipient: string;
  issued: string;
  due: string;
  tax: number;
  lines: Line[];
  english: boolean;
  source?: string;
};
export type Invoice = {
  id: string;
  version: number;
  body: Body;
  status: "draft" | "sent" | "cancelled";
  number: string | null;
  total: number;
  paid: number;
  payments: { day: string; cents: number }[];
};
export function totals(lines: Line[], tax: number) {
  const base = lines.reduce((n, x) => n + x.cents, 0);
  const extra = Number(
    (BigInt(base) * BigInt(tax) + BigInt(5000)) / BigInt(10000),
  );
  return { base, extra, total: base + extra };
}
export function balance(rows: Invoice[], today: string) {
  const s = { issued: 0, paid: 0, pending: 0, overdue: 0 };
  for (const r of rows)
    if (r.status === "sent") {
      s.issued += r.total;
      s.paid += r.paid;
      s.pending += r.total - r.paid;
      if (r.body.due < today) s.overdue += r.total - r.paid;
    }
  return s;
}
export function state(r: Invoice, today: string) {
  if (r.status === "draft") return "Borrador";
  if (r.status === "cancelled") return "Cancelada";
  if (r.total === r.paid) return "Pagada";
  return (
    (r.paid ? "Pago parcial" : "Enviada") +
    (r.body.due < today ? " · Vencida" : "")
  );
}

// Keep each entry in the stored invoice so billing reservations and rounding survive grouping.
export function groupInvoiceLines(lines: Line[]) {
  type Group = {title:string; ms:number; cents:number; indices:number[]; lines:Line[]};
  const groups = new Map<string,Group>();
  lines.forEach((line,index)=>{
    const title = line.entry
      ? (line.projectId ? line.title : line.title.replace(/^\d{4}-\d\d-\d\d · /,""))
      : line.title;
    const key = line.entry
      ? JSON.stringify([line.projectId, title.trim().replace(/\s+/g," ").normalize("NFC").toLowerCase()])
      : "manual-"+index;
    let group = groups.get(key);
    if (!group) {
      group = { title, ms:0, cents:0, indices:[], lines:[] };
      groups.set(key, group);
    }
    group.ms += line.ms ?? 0;
    group.cents += line.cents;
    group.indices.push(index);
    group.lines.push(line);
  });
  return [...groups.values()];
}
