VEREDICTO: REJECT CODE
Historia: US-5 (#38) · Spec: openspec/changes/us-5-pantalla-estaciones-vehiculos/specs/pantalla-estaciones/spec.md · Vuelta: 1
## Hallazgos
- CA3 · apps/web/src/App.tsx:93 · el indicador `semaforo-indicador` no tiene ningún color: `apps/web` no tiene hoja de estilos (no hay CSS en `apps/web/src` ni enlazado en `apps/web/index.html`) y el `●` se renderiza sin color ni clase → la spec pide "un indicador de color" junto al texto del semáforo, con el color dado por CSS según `data-semaforo` (LLENA/VACIA/NORMAL). Se espera una regla de color por `data-semaforo` (fichero CSS o estilo en línea, sin dependencias nuevas).

Notas (no bloqueantes, no son hallazgos de esta vuelta): `[US-5] CA8` valida la marca con `v.marca !== null` en lugar de comparar con "batería baja"; hoy el resultado es el mismo porque la API solo devuelve esa marca. La selección de ficha no cancela la petición anterior si el usuario pulsa "Ver" dos veces seguidas; fuera de los CA.

Comprobaciones realizadas: `npx vitest run --root apps/web src/test/e1-us-5.test.tsx` → 10/10 OK. `npx tsc -p apps/web/tsconfig.json --noEmit` → sin errores. Endpoints: solo `/api/estaciones`, `/api/vehiculos` y `/api/estaciones/:id`, todos ya existentes. Sin paquetes nuevos (`package.json` sin cambios). Labels, roles y textos según `design.md`. Error de carga de estaciones capturado con `role="alert"` y texto exacto. Sin importes, sin mapa, sin GPS ni login. Alcance del diff: solo `apps/web/src/App.tsx` y `apps/web/src/test/`, además de docs y openspec.
