import test from "node:test";
import assert from "node:assert/strict";
import {duration,reportTasks} from "../lib/reportTasks.ts";
test("Combina tareas por proyecto y suma antes de truncar segundos",()=>{
 const rows=reportTasks([
  {project_id:"a",task:"Main page",duration_ms:92500},
  {project_id:"a",task:" main   PAGE ",duration_ms:179700},
  {project_id:"b",task:"Main page",duration_ms:3000},
  {project_id:null,task:"Main page",duration_ms:4000}
 ]);
 assert.equal(rows.length,3);
 assert.equal(rows[0].tasks.length,1);
 assert.equal(duration(rows[0].tasks[0].ms),"00:04:32");
 assert.equal(rows[1].ms,3000);
 assert.equal(rows[2].ms,4000);
});
test("Duración acumulada de más de 24 horas y periodos vacíos",()=>{
 assert.equal(duration(90000000),"25:00:00");
 assert.deepEqual(reportTasks([]),[]);
});
test("Traduce el proyecto vacío sin cambiar el nombre de la tarea",()=>{
 const entry={project_id:null,task:"Main page",duration_ms:3000};
 assert.equal(reportTasks([entry])[0].name,"Sin proyecto");
 const en=reportTasks([entry],"No project")[0];
 assert.equal(en.name,"No project");
 assert.equal(en.tasks[0].title,entry.task);
});
