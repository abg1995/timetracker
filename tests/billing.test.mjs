import test from "node:test";
import assert from "node:assert/strict";
import { amount, parseRate, summarize } from "../lib/billing.ts";

test("Tarifas en céntimos", () => {
  assert.equal(parseRate("35,50"), 3550);
  assert.equal(parseRate("0.1"), 10);
  for (const price of ["", "0", "-1", "12.345", "NaN", "1e3"]) assert.equal(parseRate(price), null);
});
test("Duración real, redondeo por registro y horas sin tarifa", () => {
  assert.equal(amount({duration_ms:1800000, rate_cents:1}), 1);
  assert.deepEqual(summarize([
    {duration_ms:900000, rate_cents:4000},
    {duration_ms:3600000, rate_cents:null},
    {duration_ms:1800000, rate_cents:3500}
  ]), {billed:2700000, free:3600000, cents:2750});
});
