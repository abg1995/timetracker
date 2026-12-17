export type Budget = {
  fixed_cents: number | null;
  hour_units: number | null;
  received_cents: number | null;
  scope_text: string | null;
};
export type Job = Budget & {
  id: string; name: string; rate_cents: number | null;
  clients?: {name:string} | null;
};
export function quote(p: Pick<Job,"fixed_cents"|"hour_units"|"rate_cents">) {
  if (p.fixed_cents) return p.fixed_cents;
  if (!p.hour_units || !p.rate_cents) return null;
  return Number((BigInt(p.hour_units)*BigInt(p.rate_cents)+BigInt(50))/BigInt(100));
}
export function level(used:number, limit:number) {
  return used>limit ? "Excedido" : used===limit ? "Agotado" :
    used*10>=limit*9 ? "Aviso 90 %" : used*10>=limit*8 ? "Aviso 80 %" : "";
}
export const hours = (ms:number) => (ms/3600000).toLocaleString("es-ES",{maximumFractionDigits:2})+" h";
