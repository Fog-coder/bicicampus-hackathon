VEREDICTO: TESTS OK
Historia: US-22 · Spec: openspec/changes/us-22-recargo-exceso/specs/tarifa-prestamo/spec.md · Vuelta: 1
## Hallazgos
(ninguno)

## Verificación realizada
- Emparejamiento por id: CA1, CA2, CA3, CA3b y CA3c tienen cada uno un único `it('[US-22] CAx …')` en `apps/api/test/e3-us-22.test.ts`, con el mismo nombre que el escenario de la spec.
- Sin código: `npx vitest run apps/api/test/e3-us-22.test.ts` → 5 de 5 fallan. CA1, CA3, CA3b y CA2 fallan por `recargoCent` 0 frente a 500 y por `totalCent` ausente; CA3c falla por `calcularRecargo is not a function`.
- Cifras recalculadas a mano (reloj 08:50Z = 09:50 Madrid, `ST-05`, sin bono salvo indicación):
  - CA1: 04:30Z → 260 min; `50 * ceil(230/15)` = 800; tope 600 - 0 = 600; total 600 + 500 = 1100; excedido (260 > 240).
  - CA3: PRE-T1 08:04Z → 46 min; `50 * ceil(16/15)` = 100; total 100; PRE-T2 u5 04:30Z → 260 min, 600 + 500 = 1100.
  - CA3b: PRE-T1 04:50Z → 240 min; `50 * ceil(210/15)` = 700 → 600; excedido false (240 no > 240); total 600. PRE-T2 04:49Z → 241 min; `50 * ceil(211/15)` = 750 → 600; excedido true; total 1100.
  - CA3c: `calcularRecargo(true)` = 500, `calcularRecargo(false)` = 0.
  - CA2: PRE-T0 FINALIZADA 02:10Z–06:30Z = 260 min, `importe_cent` 300 (07:30 Madrid, mismo día que la devolución); PRE-T1 P-001 08:40Z → 10 min; patinete `50 + 10 * 15` = 200; `min(200, 600 - 300)` = 200; total 200. Si el recargo contara: pagado 800, importe 0, así que la aserción de importe distingue la regla.
  - Fechas de inicio y `minutos` coinciden con la tabla de datos del design.md; los codigos `BC-T001`, `BC-T002` y `BC-T010` no colisionan.
- Distinción con y sin la regla: CA1 (recargo 0 sin regla), CA3 (control PRE-T2 exige 500 y PRE-T1 exige 0), CA3b (240 exacto no recarga, 241 sí, detecta `>=` y `>241`), CA2 (recargo contado en el tope daría importe 0), CA3c (unitario, true/false).
- Ids de la semilla: u1, u5 (GESTOR, sin bono), B-001, B-002, B-003 (bicis), P-001 (patinete), ST-05 y ST-01 existen en `seed.ts`; `createApp(db, now)` y `openDb(file)` tienen la firma que usa el test.
- Coherencia con la spec: la spec pide `totalCent` en la respuesta 200 y `recargo_cent` en la fila, y los tests lo comprueban. Los `minutos`, `excedido` y estados de los escenarios coinciden con los de la spec. Los tests no usan campos fuera de la spec, salvo `fila(db,'PRE-T1').estado === 'FINALIZADO'` en CA3b, que es precondición consistente con "devuelve".
- Alcance: `git status --porcelain` muestra `docs/trabajo/historias-E3.md`, `docs/trabajo/issues/US-22.md` (ignorados por decisión humana), `apps/api/test/e3-us-22.test.ts` y `openspec/changes/us-22-recargo-exceso/`. Todo dentro de los directorios permitidos. `git diff --name-only main...HEAD` lista ficheros de US-15 porque el `main` local está desactualizado (`main..HEAD` = commits de PR #87); no son de US-22.

## Nota no bloqueante
- La spec de US-22 es ADDED-only y el requisito R1 de `openspec/specs/tarifa-prestamo/spec.md` conserva la frase "En esta historia `recargoCent` = 0". El propio requisito nuevo dice que la sustituye, y los escenarios de R1 (30 y 10 min) siguen dando 0, así que no hay ambigüedad de comportamiento. Al archivar conviene que la frase de R1 quede marcada como superada, para no dejar dos textos contradictorios en la spec principal.
