VEREDICTO: TESTS OK
Historia: US-16 · Spec: openspec/changes/us-16-recargo-devolucion-libre/specs/tarifa-prestamo/spec.md · Vuelta: 1

## Hallazgos
- Sin hallazgos bloqueantes.
- Nota no bloqueante · spec.md (CA3) · la spec escribe "fila FINALIZADA"; el test (`PRE_T0`) usa `estado = 'FINALIZADO'`, que es el valor del CHECK de `schema.sql:43`. El test es el correcto; conviene alinear el wording de la spec en la próxima edición.

## Comprobaciones
- Emparejamiento: CA1 → `[US-16] CA1 recargo sin bono`; CA1b → `[US-16] CA1b la función pura del recargo`; CA2 → `[US-16] CA2 el recargo no se descuenta con el bono`; CA3 → `[US-16] CA3 el recargo no cuenta para el tope diario`; CA4 → `[US-16] CA4 la devolución en estación no lleva recargo`; CA5 → `[US-16] CA5 una devolución rechazada no cobra recargo`. Cada test lleva su id en el nombre.
- Datos: PRE (u1/P-017/ST-06, u2/P-001/ST-01, u5/P-001/ST-01), PRE_T0 (u1, B-003, Z-01, importe 500, recargo 100, 06:20–06:30Z) y `INICIO` `08:40Z` coinciden con spec y design. `createApp(db, () => new Date('2026-12-01T09:50:00+01:00'))` = 08:50Z. Los campos de `prestamo` existen en `schema.sql` y el estado `FINALIZADO` es válido.
- Fallo sin código (`npx vitest run apps/api/test/cr1-us-16.test.ts`): 6 de 6 fallan, y cada uno por su propia aserción, no por la importación:
  - CA1 falla en la línea 54 (`recargoCent` 0 ≠ 100). Con `routes/prestamos.ts:310` fijo en `const recargoCent = 0`, `importeCent` (200) y `minutos` ya pasan.
  - CA1b falla con `TypeError: recargoDevolucionLibre is not a function` (línea 63). Vitest no falla la carga del fichero entero, solo esta prueba.
  - CA2 falla en la línea 80; CA3 en la 97 (`importeCent` 100 sí pasa, como dice el design).
  - CA4 falla en la línea 118 (control u5 con recargo 100). La parte PRE-T1 (recargo 0, línea 114) pasa sin código, como esperaba el design.
  - CA5 falla en la línea 138 (`ok.body.recargoCent`). La primera mitad (409 `ZONA_PROHIBIDA`, fila EN_CURSO con NULL) pasa sin código, como esperaba el design.
- Alcance: `git diff --name-only main...HEAD` no devuelve nada (los ficheros están sin commit). Los ficheros sin seguimiento están en `apps/api/test/` y `openspec/changes/`, y `docs/trabajo/issues/US-16.md` y `.claude/launch.json` son excluidos por el encargo. No hay ficheros fuera de las rutas permitidas ni cambios de `package.json`.
- Regresión: `apps/api/test/e3-us-19.test.ts` (líneas 47, 51, 124) espera `recargoCent` 0, pero todas sus devoluciones son en estación (`{ estacionId: 'ST-05' }`), así que siguen siendo válidas tras el cambio. `cr1-us-13` no compara `recargoCent`.
- UI: no hay tests de UI en esta historia.
