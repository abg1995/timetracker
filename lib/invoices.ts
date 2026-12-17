import type { profile } from "../components/BusinessProfile";
export type Line = {
  title: string;
  cents: number;
  entry?: string;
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
