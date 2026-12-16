# Time Tracker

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
