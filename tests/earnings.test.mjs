import test from "node:test";
import assert from "node:assert/strict";
import {livePieces, periodCents, summarize} from "../lib/billing.ts";
import {reportRange} from "../lib/time.ts";

const zone="Asia/Makassar";
const timer={
  timer_zone:zone,
  accumulated_ms:4500000,
  running_since:null,
  pending_days:{"2026-12-17":{first:"2026-12-17T01:00:00Z",ms:900000}}
};
const at=Date.parse("2026-12-17T03:15:00Z");
test("Pausa y reanudación sin hueco ni recálculo de tarifa histórica",()=>{
  const saved=summarize([{duration_ms:3600000,rate_cents:2000}]).cents;
  assert.equal(livePieces(timer,at,3000)[0].cents,750);
  assert.deepEqual(livePieces(timer,at,3000),livePieces(timer,at+3600000,3000));
  const resumed={...timer,running_since:"2026-12-17T03:00:00Z"};
  assert.equal(saved+livePieces(resumed,at,3000)[0].cents,3500);
  assert.deepEqual(livePieces(resumed,at,null),[]);
});
test("Cambio de mes y día local, semana común",()=>{
  const end=Date.parse("2026-12-01T00:15:00+08:00");
  const rows=livePieces({...timer,pending_days:{},running_since:"2026-11-30T23:30:00+08:00"},end,3000);
  assert.deepEqual(rows.map(x=>x.cents),[1500,750]);
  for(const [filter,expected] of [["today",750],["week",2250],["month",750]]){
    const range=reportRange(filter,"","",new Date(end),zone);
    assert.equal(periodCents(rows,+range.from,+range.to),expected);
  }
});
test("Día de 25 horas en Madrid",()=>{
  const rows=livePieces({timer_zone:"Europe/Madrid",pending_days:{},running_since:"2026-10-25T00:00:00+02:00"},Date.parse("2026-10-26T00:00:00+01:00"),100);
  assert.deepEqual(rows.map(x=>x.cents),[2500]);
});
