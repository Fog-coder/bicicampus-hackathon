VEREDICTO: TESTS OK
Historia: US-10 · Spec: openspec/changes/us-10-bateria-exceso/specs/devolucion-vehiculo/spec.md y openspec/changes/us-10-bateria-exceso/specs/mantenimiento-reservas/spec.md · Vuelta: 1
## Hallazgos
Ninguno.

## Comprobaciones
- Emparejamiento por id: CA1, CA2, CA2b, CA3, CA4, CA5, CA6, CA6b, CA7, CA8, CA9 y CA9b tienen un `it('[US-10] CAx …')` en `apps/api/test/e2-us-10.test.ts`. Los 12 criterios de la spec están cubiertos y no hay tests huérfanos.
- Firmas contra spec y design: `bateriaTrasDevolucion(tipo, bateria, minutos)`, `superaLimite(inicio: Date, fin: Date)` y `prestamosAExceder(prestamos, now)` coinciden con las del design. Las rutas son `POST /api/prestamos/:id/devolver` y `POST /api/mantenimiento/ejecutar`, sin rutas nuevas. Las respuestas que se comprueban (`minutos`, `vehiculoId`, `excedido`, `estado`, `{ reservasCaducadas: [] }`) coinciden con la spec.
- Aritmética de los escenarios: CA1 10 min → 20−3 = 17; CA2 8 min → 50−2 = 48; CA2b tabla [50,50,49,49,48,48]; CA3 30 min → max(0, 2−10) = 0; CA4 40 min bici NULL, P-017 30 min → 10; CA5 260 min; CA6 240 exactos → false y 241 (08:09:59.999Z) → true; CA6b; CA7 40 min y 260 min (04:30Z); CA8/CA9 con el reloj del design; CA9b devuelve ['P-B'].
- Datos de partida contra `apps/api/src/seed.ts`: P-001 patinete en ST-01 con batería 100; P-017 patinete en ST-06 con batería 20 (BATERIA_FIJA[0]); B-001 y B-002 bicis en ST-01 con batería NULL; ST-05 activa. Coinciden con el design.
- Fallo sin código: `npx vitest run apps/api/test/e2-us-10.test.ts` → 12 de 12 fallan. Las funciones puras fallan con `is not a function` (CA2b, CA6b, CA9b). Los tests de endpoint fallan por aserción sobre valores reales (p. ej. CA1 recibe batería 20 en vez de 17; CA5 recibe `excedido` false; CA8 recibe `excedido` 0). Ningún test pasa sin código.
- Alcance: `git status --porcelain` muestra solo `apps/api/test/e2-us-10.test.ts` y `openspec/changes/us-10-bateria-exceso/` (sin cambios fuera de `apps/api/test/` y `openspec/`). `git diff --name-only main...HEAD` no devuelve nada.
- Decisiones del equipo: la decisión de US-8 (2026-12-03) deja el marcado de exceso del mantenimiento fuera de US-8 y lo asigna a otra historia, que es US-10 y es lo que cubren CA8 y CA9. La decisión de US-9 (`excedido` y batería no cambian en la devolución) queda resuelta aquí. Ninguna contradicción.

## Aviso sobre el GIVEN de CA7 (devolucion-vehiculo)
Valoración: detalle de redacción, no ambigüedad de comportamiento. No obliga a reabrir la spec.
- El GIVEN tiene dos valores de `inicio` para PRE2 (05:00Z y 04:30Z). Sin embargo, la propia frase lleva «(260 minutos)», y con el reloj a 08:50Z solo 04:30Z da 260 min. Con 05:00Z el resultado sería 230 min y `excedido` false, lo que contradice el THEN. El design fija 04:30Z.
- Por tanto, el comportamiento esperado está determinado sin lugar a dudas y el test (04:30Z) es el correcto.
- Nota para el DEV (no bloquea): conviene borrar el `inicio` duplicado «05:00:00.000Z» del GIVEN de CA7 antes de archivar el change, para que la spec no tenga dos valores. Es una edición de texto, no un cambio de criterio.
