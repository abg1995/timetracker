# Time Tracker

## 1.11.0 · Documentos por tarea

- Informes con membrete comercial y facturas agrupadas por tarea. Importación por proyecto y mes sin perder las reservas individuales.

## 1.10.0 · Manual timer

- Contador independiente con minutos de trabajo y descanso editables. La siguiente fase empieza al pulsar su botón. Reiniciar ciclo permite cambiar las duraciones.
- Mantiene la cuenta durante la navegación interna, sin crear registros. Al recargar se restablece a 45 y 10 minutos.

## 1.9.3 · Clientes en facturas

- Al crear o editar un borrador puedes copiar el nombre de un cliente guardado o escribirlo manualmente. La lista excluye la papelera. El correo solo sirve para distinguir nombres similares.

## 1.9.2 · Idioma de exportación

- Reports permite elegir español o inglés para PDF y CSV. La preferencia se comparte con Projects en este navegador. Los nombres y descripciones se conservan tal como se escribieron. El CSV sigue detallando las sesiones.

## 1.9.1 · PDF de horas por tarea

- Reports agrupa las sesiones dentro del periodo por proyecto y nombre de tarea, ignorando mayúsculas y espacios repetidos. Se suman los milisegundos antes de mostrar la duración.
- El PDF de horas de Projects suma las duraciones y los importes históricos por tarea sin mostrar las fechas de cada sesión. El historial, el CSV y las facturas mantienen su formato.

## 1.9.0 · Ingresos estimados y privacidad

- Time Tracker muestra el importe de la tarea activa si el proyecto tiene tarifa. Al reanudar se conserva el valor de cada sesión guardada. Las pausas no suman tiempo.
- Dashboard estima hoy, semana y mes en la zona elegida y muestra el pendiente de todas las facturas emitidas al cargar la página. No se incluyen cobros manuales de Projects ni impuestos en el valor del tiempo.
- Los importes de los registros recientes corresponden a sus sesiones guardadas. El Dashboard mantiene su lista de siete días.
- El ojo oculta los importes en pantalla y Documents. Preferencia por navegador. Los PDF y CSV mantienen su contenido. Sin cambios en Supabase.

## 1.8.0 · Facturas

- Documents → Facturas permite añadir servicios, importar sesiones facturables o crear un borrador desde una propuesta aceptada o proforma. Revisa el precio de origen antes de añadir otras líneas.
- Emisión manual con número anual por cuenta. El PDF se envía fuera de la aplicación. Impuesto porcentual opcional y campos de identificación libres. No hay validación fiscal.
- Los borradores reservan sesiones. Cancelar sin pagos las libera. Los cobros parciales se confirman individualmente y no se pueden deshacer desde la interfaz.
- El resumen solo considera facturas emitidas. El saldo vencido forma parte del pendiente. Los cobros de Projects son independientes. Las facturas quedan fuera del JSON de respaldo.
- Aplicar invoices una sola vez antes del despliegue.

## 1.7.0 · Documents

- Presupuestos y proformas numerados por cuenta, año y tipo. El importe inicial procede del proyecto y se guarda como precio cerrado editable al crear el documento.
- Duplicar y editar conserva el original. El idioma, contacto, fecha y servicios quedan guardados. El PDF se genera al descargarlo.
- Los estados se cambian manualmente. La papelera propia permite restaurar. No se envían correos, generan facturas fiscales ni actualizan cobros.
- Las descargas directas de Projects y la copia JSON del tracker no incluyen el archivo de Documents. Aplicar commercial_documents una vez.

## 1.6.0 · Documentos en español e inglés

- Projects permite eliminar el presupuesto tras confirmar. Se conservan cobros, tarifa, horas y archivos descargados.
- El idioma de los PDF de proyecto se recuerda en el dispositivo. Los textos propios se mantienen sin traducir.
- La proforma usa el presupuesto completo en EUR. No es una factura fiscal ni un cálculo del saldo pendiente.

## 1.5.0 · Presupuestos y cobros

- Projects permite definir precio cerrado o estimación según tarifa actual y horas decimales. El consumo incluye todos los tiempos finalizados y solo los importes facturables. Avisos visuales al 80 %, 90 %, 100 % y por exceso.
- El importe recibido es acumulado y manual. No aparece en los PDF. El presupuesto por horas se recalcula si cambia la tarifa del proyecto. Los registros conservan sus tarifas.
- Ajustes guarda la identidad profesional para los nuevos PDF de Projects. El emblema se incluye como recurso público. El informe incluye todo el proyecto, también las tareas no facturables.
- La copia JSON incluye los campos de presupuesto y cobros. El perfil se guarda por cuenta fuera de la copia. Moneda EUR. Aplicar budgets una sola vez.

## 1.4.0 · Tarifas y horas facturables

- Projects permite fijar una tarifa por hora en EUR. Se copia al guardar una entrada manual o detener el cronómetro. El historial existente permanece como no facturable.
- Reports permite cambiar cada registro por separado. El resumen y el CSV calculan el importe estimado a partir de los milisegundos trabajados y redondean por registro al céntimo. No incluyen impuestos, facturas ni cobros.
- Las copias nuevas conservan tarifas. Las antiguas recuperan registros sin tarifa. Aplicar tracker_rates una sola vez antes del despliegue.

## 1.3.0 · Copias y solapamientos

- Ajustes permite descargar un JSON sin cifrar de clientes, proyectos y registros finalizados. Detener antes el cronómetro. Se excluyen papelera, preferencias y Pomodoro.
- Restauración en la misma cuenta con vista previa. Solo añade elementos ausentes, conserva los cambios y omite los elementos en papelera y sus dependientes. No recupera versiones anteriores de registros existentes.
- Avisos antes de guardar horas manuales, cambiar intervalos y recuperar sesiones. Los intervalos agrupados pueden incluir pausas. El aviso permite continuar.
- Aplicar una sola vez tracker_backup antes del despliegue.

## 1.2.0 · Historial, resumen y papelera

- El buscador filtra todo el historial por tarea, proyecto o cliente, sin distinguir acentos. Los límites de fecha son locales e inclusivos. La tarjeta muestra el total completo de la tarea.
- Hoy y Esta semana (lunes a domingo hasta hoy) incluyen el cronómetro actual y sus pausas guardadas en el servidor. Reports solo suma registros finalizados. Una sesión iniciada en otra zona mantiene el desglose de su zona inicial.
- La papelera guarda lotes sin caducidad. Cada cliente lleva sus proyectos y registros vigentes. Cada proyecto lleva sus registros vigentes. Los lotes previos se restauran por separado, empezando por el cliente. El borrado definitivo requiere escribir BORRAR.
- El control de sesión está dentro de Tiempo por día. La papelera junto a Play mueve el grupo completo. Detener el cronómetro antes de mover su tarea o sus proyectos.
- Supabase requiere la migración tracker_trash una sola vez antes del despliegue. No repetir migraciones anteriores. Conservar la migración si se revierte el código. Una versión anterior puede mostrar registros de la papelera y borrar directamente, por lo que conviene restaurar los lotes antes de volver a la 1.1.
- Verificación con Node 24 mediante node --experimental-strip-types --test tests/time.test.mjs y npm run build.

## 1.1.0 · Preferencias y conexión

- Ajustes permite elegir Claro, Oscuro o Sistema. El valor inicial sigue siendo Oscuro.
- La zona es automática por defecto. La elección y el tema se guardan en el navegador o PWA de cada dispositivo.
- La zona seleccionada se usa para nuevos cronómetros, entradas manuales, edición, tareas, calendario, Reports y CSV. Los cronómetros activos conservan su zona de inicio. Cambiar de zona no divide de nuevo las sesiones ya guardadas.
- La hora del indicador corresponde a la última lectura confirmada del cronómetro. En directo indica que el canal está suscrito. Consulta periódica usa la lectura de respaldo cada 30 segundos con la app visible. Sin conexión no encola cambios.
- Sin migración de Supabase. Para revertir, revertir el commit y reinstalar con npm ci.
- Prueba de fechas con Node 24 mediante node --experimental-strip-types --test tests/time.test.mjs.

## 1.0.0 · Candidata para pruebas

Base de GitHub fbea114. La versión de Ajustes se lee de package.json.

- Las entradas manuales usan el día del dispositivo y validan HH:MM:SS.
- Editar solo el texto o el proyecto conserva la hora original y la duración exacta.
- Reports pagina el historial y usa los mismos límites locales para pantalla y PDF.
- El CSV mantiene cada fecha y descripción en una única celda.
- Se admite la clave pública moderna de Supabase y se conserva la compatibilidad con ANON_KEY.
- Se desactiva temporalmente el borrado de cuenta. La acción anterior podía dejar datos parcialmente borrados y el usuario de Auth seguía existiendo.

### Antes de publicar

1. Ejecutar supabase/checks/v1.sql en el SQL Editor del proyecto correcto. Solo lee metadatos. Investigar cualquier REVISAR antes de modificar la base. La existencia de políticas no acredita que sus reglas sean correctas.
2. Con Node 24, ejecutar npm ci, node --experimental-strip-types --test tests/time.test.mjs y npm run build con las variables públicas del proyecto.
3. Con una cuenta de prueba, iniciar en el móvil, pausar en el Mac, esperar, reanudar y detener. Verificar el tiempo activo en Reports y comprobar que editar el nombre conserva la duración. Revisar una exportación y probar el Pomodoro al cambiar de página.
4. Confirmar la versión en Ajustes tras el despliegue. Para revertir este cambio de aplicación, revertir el commit de la versión y desplegar de nuevo. Esta versión no aplica cambios SQL.

### Límites conocidos

- El repositorio supone que ya existen clients, projects y time_entries. Las migraciones disponibles no reconstruyen una instalación vacía.
- Calendar consulta desde tres meses atrás hasta un mes adelante. Un bloque con pausas puede ocupar el intervalo completo aunque la duración descontada sea correcta.
- Las sesiones manuales que cruzan medianoche siguen asignadas a su día inicial. El cronómetro automático reparte por día al detenerlo.
- La sincronización entre dispositivos requiere comprobar Realtime y los permisos en el proyecto real.
