import test from 'node:test';
import assert from 'node:assert/strict';
import {localDay, reportRange, parseDuration, csvField} from '../lib/time.ts';
import {groupSessions} from '../lib/timerGroups.ts';

test('Bali, medianoche local y rango completo', () => {
  process.env.TZ = 'Asia/Makassar';
  assert.equal(localDay(new Date('2026-12-15T16:01Z')), '2026-12-16');
  const r = reportRange('custom','2026-12-16','2026-12-16');
  assert.equal(r.from.toISOString(), '2026-12-15T16:00:00.000Z');
  assert.equal(r.to.toISOString(), '2026-12-16T15:59:59.999Z');
});
test('Madrid, domingo de cambio de hora y comienzo de semana', () => {
  process.env.TZ = 'Europe/Madrid';
  const r = reportRange('custom','2026-03-29','2026-03-29');
  assert.equal(r.to-r.from+1, 23*3600000);
  assert.equal(localDay(reportRange('week','','',r.to).from),'2026-03-23');
});
test('Rangos incompletos o invertidos', () => {
  assert.equal(reportRange('custom','',''),null);
  assert.equal(reportRange('custom','2026-11-20','2026-11-19'),null);
});
test('Duraciones', () => {
  for (const invalid of ['00:00:00','01:60:01','00:01:60','-1:10:01','1:2','']) assert.equal(parseDuration(invalid),null);
  assert.equal(parseDuration('25:00:01'),90001000);
});
test('CSV con coma y comillas', () => {
  assert.equal(csvField('A, "B"'), '"A, ""B"""');
});
test('Reanudaciones y tareas homónimas', () => {
  const row = {task:'A',duration_ms:1000};
  const rows = [{...row,id:'3',timer_group_id:'1'},{...row,id:'2'},{...row,id:'1'}];
  assert.deepEqual(groupSessions(rows).map(g=>g.total),[2000,1000]);
  assert.equal(groupSessions(rows,1)[0].total,2000);
});

import {wallTime} from '../lib/time.ts';
test('Zona manual diferente del dispositivo', () => {
  process.env.TZ = 'Europe/Madrid';
  assert.equal(wallTime('2026-12-16T07:15','Asia/Kuala_Lumpur').toISOString(),'2026-12-15T23:15:00.000Z');
  const week = reportRange('week','','',new Date('2026-12-13T17:00Z'),'Asia/Makassar');
  assert.equal(week.from.toISOString(),'2026-12-13T16:00:00.000Z');
  assert.equal(week.to.toISOString(),'2026-12-14T15:59:59.999Z');
});
test('Cambios de hora y entradas inexistentes', () => {
  process.env.TZ = 'Asia/Makassar';
  assert.equal(wallTime('2026-03-29T02:30','Europe/Madrid'),null);
  assert.equal(wallTime('2026-02-30T09:30','Europe/Madrid'),null);
  const day = reportRange('custom','2026-10-25','2026-10-25',new Date(),'Europe/Madrid');
  assert.equal(day.to-day.from+1,25*3600000);
});

import {periodTotal, searchTasks} from "../lib/taskTools.ts";
test("Buscar por cliente, proyecto y día local en tareas antiguas",()=>{
  const rows=Array.from({length:35},(_,i)=>({id:String(i),project_id:i===33?"p":null,task:"Diseño "+i,start_time:"2026-12-16T18:00:00Z",duration_ms:60000}));
  const groups=groupSessions(rows);
  const projects=[{id:"p",name:"Web",clients:{name:"Clínica"}}];
  const find=(zone)=>searchTasks(groups,projects,"clinica web diseno","p","2026-12-17","2026-12-17",zone);
  assert.equal(find("Asia/Makassar")[0].latest.id,"33");
  assert.equal(find("Europe/Madrid").length,0);
  assert.equal(searchTasks(groups,projects,"","none","","","UTC").length,34);
});
test("Resumen sin tiempo inactivo ni duplicar lo guardado",()=>{
  const start=Date.parse("2026-12-16T00:00Z");
  const total=timer=>periodTotal(1000,start,start+86400000,start+60000,timer);
  const paused={running_since:null,accumulated_ms:999999,pending_days:{
    a:{ms:10000,first:"2026-12-15T23:10Z"}, b:{ms:5000,first:"2026-12-16T00:00Z"}}};
  assert.equal(total(paused),6000);
  assert.equal(total({...paused,running_since:"2026-12-16T00:00:50Z"}),16000);
  assert.equal(total({running_since:"2026-12-15T23:00Z"}),61000);
  assert.equal(total(null),1000);
});
