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

import { TZDate } from "@date-fns/tz";

type Running = {
  pending_days: Record<string,{first:string;ms:number}>;
  running_since:string|null;
  timer_zone:string;
};

// Mirror the stop RPC: merge resumed pieces by timer-local date before rounding.
export function livePieces(timer: Running | null, now:number, rate:number|null) {
  if (!timer || !rate) return [];
  const days=new Map(Object.entries(timer.pending_days ?? {}).map(([key,p])=>
    [key,{start:Date.parse(p.first),ms:p.ms}]));
  let cursor=timer.running_since ? Date.parse(timer.running_since) : NaN;
  while(cursor<now){
    const local=new TZDate(cursor,timer.timer_zone);
    const key=local.toISOString().slice(0,10);
    local.setHours(24,0,0,0);
    const end=Math.min(now,local.getTime());
    if(!(end>cursor))break;
    const part=days.get(key)??{start:cursor,ms:0};
    part.ms+=end-cursor;
    days.set(key,part);
    cursor=end;
  }
  return Array.from(days.values(),({start,ms})=>({start,cents:amount({duration_ms:ms,rate_cents:rate})}));
}

export function periodCents(rows:{start:number;cents:number}[],from:number,to:number){
  return rows.reduce((sum,row)=>row.start>=from&&row.start<=to?sum+row.cents:sum,0);
}
