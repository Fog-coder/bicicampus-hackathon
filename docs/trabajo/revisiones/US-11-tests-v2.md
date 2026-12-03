VEREDICTO: TESTS OK
Historia: US-11 · Spec: openspec/changes/us-11-acciones-vehiculo-pantalla/specs/pantalla-acciones-vehiculo/spec.md (y specs/devolucion-vehiculo/spec.md) · Vuelta: 2
## Hallazgos

Sin hallazgos.

Comprobaciones realizadas:
- Emparejamiento por id: API `apps/api/test/e2-us-11.test.ts` tiene CA5a, CA5b, CA5c, CA5d; web `apps/web/src/test/e2-us-11.test.tsx` tiene CA1 a CA8. Todos los ids están en el nombre del `it` y coinciden con los CA de ambas specs.
- Título de CA1: la spec (ya corregida) fija `<id> · Bici · <estación>` sin "· batería" para bicis, igual que el design. El test comprueba el heading exacto "B-001 · Bici · Ágora" y que la ficha no contiene "batería". Coincide.
- Ficha única: la spec dice "la sección" y el design la define como una sola `section` tras pulsar "Ficha"; las consultas `getByRole` sin ambigüedad lo respaldan. Abrir otra ficha sustituye a la anterior: la suposición de CA1 es coherente con ambos documentos.
- Sin código: `npx vitest run apps/api/test/e2-us-11.test.ts` → 4/4 fallan (404 donde se espera 200 y 422). `npx vitest run --root apps/web src/test/e2-us-11.test.tsx` → 8/8 fallan (no existe el botón "Ficha"). Ningún test pasa sin código.
- Controles previos a la acción presentes: CA1 región "Ficha de vehículo" ausente; CA3 región "Tu préstamo" ausente; CA4 y CA8 sin `role="alert"` antes de pulsar; CA5 cambio a u2 y desaparición de la región.
- Datos de partida frente al design: P-004 (88), P-002 (96), B-001 (bateria null, ST-01), P-018 (19, ST-07), RES-T1, PRE-T1 (BC-7K3Q), PRE-T0 (BC-T000), JSON de devolución y errores 409 coinciden. Las 8 estaciones de CA6 y su orden coinciden con la spec. Las columnas de la fila `prestamo` de los tests coinciden con `apps/api/src/schema.sql`; `excedido` se devuelve como booleano como en `prestamos.ts`.
- UI: `afterEach(cleanup)` presente; `fetch` mockeado con los JSON del design; consultas por rol, label y texto acotadas con `within`; el único testId es `cronometro`, definido en design.md.
- Alcance: `git status --porcelain` solo muestra `apps/api/test/e2-us-11.test.ts`, `apps/web/src/test/e2-us-11.test.tsx`, `docs/trabajo/revisiones/US-11-tests-v1.md` y `openspec/changes/us-11-acciones-vehiculo-pantalla/`. `git diff --name-only main...HEAD` vacío. No hay cambios en paquetes.
- Decisiones: `.claude/memory/decisiones.md` no contradice los tests (usuario u1 por defecto, selector sin opción vacía, botón "Ficha", endpoint `GET /api/prestamos/en-curso` ratificado por el DEV, 422 `VALIDATION_ERROR` para cabecera ausente o usuario desconocido).
