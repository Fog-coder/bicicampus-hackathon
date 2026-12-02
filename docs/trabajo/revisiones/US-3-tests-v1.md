VEREDICTO: WRONG OR AMBIGUOUS SPEC
Historia: US-3 · Spec: openspec/changes/us-3-buscar-vehiculos/specs/busqueda-vehiculos/spec.md · Vuelta: 1

## Hallazgos
- CA8 · openspec/changes/us-3-buscar-vehiculos/specs/busqueda-vehiculos/spec.md:9-12 · El GIVEN usa la semilla, pero ST-09 tiene 0 vehículos (apps/api/src/seed.ts:16 y la asignación de bicis y patinetes). Por tanto `GET ?estacionId=ST-09` devuelve `[]` aunque la ruta ignore `activa`. El AND dice que el vacío "procede de la regla activa = false", y eso no es cierto con esta semilla. El requisito "los de una estación inactiva no aparecen" no tiene ningún test que pueda fallar (CA9 tampoco, porque ST-09 no aporta vehículos al total de 80) → la spec debe dar un vehículo en una estación inactiva en el GIVEN (p. ej., insertarlo en la propia prueba sobre ST-09) o cambiar el escenario, y el test debe reflejarlo.
- CA8 · apps/api/test/e1-us-3.test.ts:89-97 · Consecuencia del punto anterior: el test pasa con cualquier implementación que filtre por `estacionId` sin mirar `activa`. → Tras corregir la spec, el test necesita un vehículo en ST-09 y comprobar que no aparece.
- Requisito de forma (sin CA) · openspec/changes/us-3-buscar-vehiculos/specs/busqueda-vehiculos/spec.md:5 · La spec exige que cada elemento tenga la forma `id`, `tipo`, `estacionId`, `estado`, `bateria` (`null` en bicis). Los tests solo comparan `id` (helper `ids()`, apps/api/test/e1-us-3.test.ts:9); ningún test comprueba `tipo`, `estacionId`, `estado` ni que `bateria` sea `null` en bicis. → Comparar esos cinco campos con toMatchObject (sin exigir campos extra, así US-4 puede añadir campos), p. ej. en CA1 y CA9. Esto es una corrección de tests, no de la decisión del equipo sobre toMatchObject.

## Emparejamiento CA ↔ test (apps/api/test/e1-us-3.test.ts)
- CA1 ↔ línea 21 (tipo=PATINETE, 20, P-001..P-020): correcto.
- CA2 ↔ línea 30 (bateriaMin=20, 17, P-001..P-017, sin P-018/19/20): correcto. Verificado con la semilla: P-017 = 20, P-018 = 19.
- CA3 ↔ línea 43 (tipo=BICI&bateriaMin=50 → []): correcto.
- CA4 ↔ línea 51 (bateriaMin=50 → 13, P-001..P-013, sin bicis): correcto. Verificado: P-013 = 52, P-014 = 48.
- CA5 ↔ línea 61 (ST-08 → 7, B-056..B-060, P-019, P-020): correcto.
- CA6 ↔ línea 70 (ST-08 + soloDisponibles → 6, sin B-060): correcto. B-060 es AVERIADO en la semilla.
- CA7 ↔ línea 80 (PATINETE + ST-07 + bateriaMin=19 → P-018): correcto. Verificado: P-018 = 19.
- CA8 ↔ línea 89: emparejado, pero no discrimina (ver hallazgos).
- CA9 ↔ línea 99 (sin parámetros → 80, B-001..B-060 y P-001..P-020): correcto. Verificado: 60 bicis y 20 patinetes.
- Validación 422 y preguntas abiertas 1-3: sin escenario en la spec y sin test en la historia. Correcto según la spec.

## Fallo sin código
- Ejecutado `npx vitest run apps/api/test/e1-us-3.test.ts`: 9 de 9 fallan con `expected 404 to be 200`, porque no existe la ruta `/api/vehiculos`. Fallan antes de comprobar nada del contenido. Correcto en fase roja, pero los asserts de contenido (CA1-CA9) aún no se han ejercitado.

## Alcance
- `git status --porcelain`: solo `apps/api/test/e1-us-3.test.ts` y `openspec/changes/us-3-buscar-vehiculos/` (ambos dentro de los directorios permitidos).
- `git diff --name-only e1-estaciones-flota...HEAD` lista ficheros fuera de los directorios permitidos (`.claude/`, `apps/api/src/routes/estaciones.ts`, `docs/evidencias/`, `docs/trabajo/revisiones/US-2-*`, `openspec/changes/archive/`, `openspec/specs/ficha-estacion/`). No los ha tocado esta fase de tests: son commits ya presentes en HEAD (`11b4e1e` us-2, `0fd8bf0`, `4667879`, `d173e35`) que la rama base `e1-estaciones-flota` no tiene. No cambia el veredicto, pero la rama base pasada no es la referencia adecuada para revisar el alcance de US-3 y conviene confirmarla antes de abrir la PR.

## Notas
- No revisado: el texto de la spec frente a `docs/epicas/E1.md` (solo se revisó la spec y el design de US-3).
- No revisado: los requisitos no funcionales de E0 (no aplican en modo tests).
- Decisión del equipo respetada: toMatchObject para ids, orden y campos. Ojo a que, hoy, toMatchObject solo se usa con `id`.
