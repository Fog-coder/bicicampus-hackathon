VEREDICTO: TESTS OK
Historia: US-19 · Spec: openspec/changes/us-19-importe-prestamo/specs/tarifa-prestamo/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

## Detalle de la revisión (no bloqueante)
- Emparejamiento CA ↔ test (apps/api/test/e3-us-19.test.ts): CA1, CA2, CA3, CA3b, CA4, CA5, CA5b tienen cada uno un `it('[US-19] CAx …')` con su id en el nombre. Los valores de los escenarios (minutos, importes, bonoAplicado null, recargoCent 0, columnas importe_cent/recargo_cent/bono_aplicado) coinciden con la spec y con la tabla de datos de `design.md`.
- Tarifa: los importes de CA3b y CA5b coinciden con la fórmula de la spec (`50 * ceil((minutos - 30) / 15)` para BICI; `50 + 15 * minutos` para PATINETE) y con la tabla "Tarifas" de E3.
- Fallo sin código: `npx vitest run apps/api/test/e3-us-19.test.ts` falla con `Cannot find module '../src/domain/tarifas.js'`; el fichero entero no llega a ejecutar ningún test. Ningún test pasa sin código. El fallo es por módulo inexistente y no por aserción, que es lo esperado en esta fase.
- Alcance: `git status --porcelain` muestra solo ficheros nuevos en rutas permitidas (`apps/api/test/e3-us-19.test.ts`, `docs/trabajo/`, `openspec/changes/us-19-importe-prestamo/`). No hay cambios en `apps/`, `packages/` ni en ficheros de configuración.
- Observación sobre `git diff --name-only main...HEAD`: lista ficheros de US-12 (zonas, schema.sql, seed.ts, decisiones.md, etc.). No provienen de la fase de tests de US-19: `git log main..HEAD` muestra solo los commits de US-12 (merge #67), y la rama local `main` (bce862b) va por detrás de la historia de la rama. Recomendación: actualizar `main` local (`git fetch`) para que el diff de la historia contenga solo US-19. No cuenta como hallazgo contra los tests de US-19.
- Dependencias y seed: `P-001`, `B-001` y `ST-05` existen en `apps/api/src/seed.ts` (IDs de vehículos y estación). Los escenarios insertan la fila PRE-T1 según el design y ponen el vehículo en `EN_USO` con `estacion_id = NULL`, tal como pide el design.
- Reloj y zona horaria: `RELOJ = 2026-12-01T08:50:00.000Z` = 09:50 Europe/Madrid (UTC+1), coherente con la spec.
- Sin decisiones de `.claude/memory/decisiones.md` que contradigan los tests (API con `createApp(db, now)`, `openDb(':memory:')`, `seed(db)`, reloj inyectado).
