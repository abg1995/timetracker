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

import { groupInvoiceLines } from "../lib/invoices.ts";
test("Agrupa por proyecto y tarea conservando importes, tiempos y reservas",()=>{
  const line = {title:"Main page",entry:"1",projectId:"a",ms:240000,cents:67};
  const lines = [line,{...line,entry:"2",title:" main  PAGE ",cents:100},
    {...line,entry:"3",projectId:"b"}, {title:"Main page",cents:10}, {title:"Main page",cents:10}];
  const groups = groupInvoiceLines(lines);
  assert.equal(groups.length,4);
  assert.equal(groups[0].ms,480000);
  assert.equal(groups[0].cents,167);
  assert.deepEqual(groups[0].lines.map(l=>l.entry),["1","2"]);
  assert.deepEqual(totals(groups,0),totals(lines,0));
});
test("Las fechas del formato anterior no aparecen en el resumen",()=>{
  const groups = groupInvoiceLines(["12","13"].map(day=>({
    entry:day,title:"2026-12-"+day+" · Legal",ms:65000,cents:18
  })));
  assert.equal(groups.length,1);
  assert.equal(groups[0].title,"Legal");
  assert.equal(groups[0].ms,130000);
});
