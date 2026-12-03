VEREDICTO: WRONG OR AMBIGUOUS SPEC
Historia: US-11 · Spec: openspec/changes/us-11-acciones-vehiculo-pantalla/specs/pantalla-acciones-vehiculo/spec.md · Vuelta: 1
## Hallazgos
- CA1 (y Requirement "Ficha del vehículo con acciones") · openspec/changes/us-11-acciones-vehiculo-pantalla/specs/pantalla-acciones-vehiculo/spec.md:11 · El título se define como `<id> · <Tipo> · <estación> · batería <n> %` para cualquier vehículo, pero en la semilla las bicis (B-001, `bateria` null) no tienen batería; el design.md (`Título de la ficha`) lo resuelve omitiendo el trozo y la spec no lo dice, así que la spec es ambigua para B-001, que CA3 abre en la ficha · Fijar en la spec el título de bicis (sin "· batería …" cuando `bateria` es null), igual que el design, o declarar el caso explícitamente. Los tests no comprueban el título de B-001, así que no hace falta cambiar tests por este punto.

Comprobaciones realizadas (sin hallazgos sobre los tests):
- Emparejamiento por id: API `e2-us-11.test.ts` tiene CA5a, CA5b, CA5c, CA5d; web `e2-us-11.test.tsx` tiene CA1 a CA8. Todos los ids están en el nombre del `it`.
- Sin código: `npx vitest run apps/api/test/e2-us-11.test.ts` → 4/4 fallan (404 donde se espera 200/422). `npx vitest run --root apps/web src/test/e2-us-11.test.tsx` → 8/8 fallan (no existe el botón "Ficha"). Ningún test pasa sin código.
- Controles: CA1 región "Ficha de vehículo" ausente antes de pulsar; CA3 región "Tu préstamo" ausente antes de pulsar; CA4 y CA8 sin `role="alert"` antes de pulsar; CA5 cambio a u2 y desaparición de la región comprobados.
- UI: `afterEach(cleanup)` presente; `fetch` mockeado con los JSON del design (estaciones, vehículos, Reserva, Prestamo, devolución, errores 409); consultas por rol, label y texto; el único testId es `cronometro`, definido en design.md; no hay cambios en package.json.
- Alcance: `git status --porcelain` solo muestra `apps/api/test/e2-us-11.test.ts`, `apps/web/src/test/e2-us-11.test.tsx` y `openspec/changes/us-11-acciones-vehiculo-pantalla/`. `git diff --name-only main...HEAD` vacío (los ficheros aún no están en commits).
- Compatibilidad: `npm test` ejecuta `vitest run` en `apps/api` y `apps/web` (jsdom en `apps/web/vite.config.ts`); los ficheros nuevos se recogen por el include por defecto. Hasta que haya código, `npm test` y el CI fallarán por estos tests, lo esperado en esta fase.
- `openspec validate us-11-acciones-vehiculo-pantalla`: válido; solo avisos de estilo (RFC 2119 y longitud), no bloquean.
- Trazabilidad de decisiones: `.claude/memory/decisiones.md` no contradice los tests (usuario u1 por defecto, selector sin opción vacía, ficha con botón "Ficha", endpoint `GET /api/prestamos/en-curso` ratificado por el DEV).
