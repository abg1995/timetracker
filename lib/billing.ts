type Session = { duration_ms: number | null; rate_cents: number | null };

export function parseRate(value: string) {
  const parts = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!parts) return null;
  const cents = Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export function amount({duration_ms, rate_cents}: Session) {
  if (!duration_ms || !rate_cents) return 0;
  return Number((BigInt(duration_ms) * BigInt(rate_cents) + BigInt(1800000)) / BigInt(3600000));
}

export function summarize(rows: Session[]) {
  let billed = 0, free = 0, cents = 0;
  for (const row of rows) {
    if (row.rate_cents) billed += row.duration_ms ?? 0;
    else free += row.duration_ms ?? 0;
    cents += amount(row);
  }
  return { billed, free, cents };
}

const eur = new Intl.NumberFormat("es-ES", {style:"currency", currency:"EUR"});
export const money = (cents: number) => eur.format(cents / 100);
