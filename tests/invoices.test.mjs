import test from "node:test";
import assert from "node:assert/strict";
import { totals, balance, state } from "../lib/invoices.ts";
test("Redondeo del impuesto sobre la base total",()=>{
  assert.deepEqual(totals([{cents:1750}],2100),{base:1750,extra:368,total:2118});
  assert.equal(totals([{cents:1750}],0).total,1750);
});
test("Pagos, vencimiento y exclusión de borradores y anuladas",()=>{
  const r={body:{due:"2026-12-17"},total:1500,paid:500,status:"sent"};
  assert.equal(state(r,"2026-12-17"),"Pago parcial");
  assert.equal(state(r,"2026-12-18"),"Pago parcial · Vencida");
  assert.equal(state({...r,paid:1500},"2026-12-18"),"Pagada");
  assert.deepEqual(balance([r,{...r,status:"draft"},{...r,status:"cancelled"}],"2026-12-18"),
    {issued:1500,paid:500,pending:1000,overdue:1000});
});
