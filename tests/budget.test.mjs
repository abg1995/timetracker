import test from "node:test";
import assert from "node:assert/strict";
import {quote,level} from "../lib/budget.ts";
test("Precio fijo independiente de la tarifa y estimación por horas",()=>{
  const p={hour_units:125,rate_cents:3500,fixed_cents:null};
  assert.equal(quote(p),4375);
  assert.equal(quote({...p,fixed_cents:5000}),5000);
  assert.equal(quote({...p,rate_cents:null}),null);
  assert.equal(quote({...p,hour_units:null}),null);
});
test("Avisos y exceso",()=>{
  assert.deepEqual([79,80,90,100,101].map(x=>level(x,100)),["","Aviso 80 %","Aviso 90 %","Agotado","Excedido"]);
});
