VEREDICTO: WRONG OR AMBIGUOUS SPEC
Historia: US-21 · Spec: openspec/changes/us-21-tope-diario/specs/tarifa-prestamo/spec.md · Vuelta: 1
## Hallazgos
- CA3 · openspec/changes/us-21-tope-diario/specs/tarifa-prestamo/spec.md (escenario "CA3 cuenta el día de la devolución") · el escenario pasa sin código (`npx vitest run apps/api/test/e3-us-21.test.ts`: 1 de 5 en verde). Su resultado esperado (100) coincide con el importe sin tope, porque el único pago previo es de 1-dic y el tope se aplica el 2-dic. Por tanto no distingue un sistema que limita bien de otro que no limita, ni un sistema que cuente el día de inicio de otro que cuente el día de la devolución en el caso con tope activo. → La spec debe añadir un caso positivo del mismo día de la devolución (p. ej. una fila FINALIZADA de u1 con `fin` `2026-12-01T23:05:00.000Z`, 00:05 Madrid del 2-dic, `importe_cent` 600, que haga `importeCent` = 0) con su valor esperado, y después el test debe reflejarlo.

## Verificación de cifras (recalculadas a mano)
- CA1: PRE-T1 de 08:40Z a 08:50Z = 10 min; patinete 50 + 10 x 15 = 200; pagado hoy = 300 + 200 = 500 (recargo 500 excluido); min(200, 600 - 500) = 100. Correcto.
- CA1b: u2 con BON-01 PLUS vigente (15-nov a 14-dic); 200 x 50 % = 100; min(100, 600 - 550) = 50. Orden inverso: min(200, 50) = 50 x 50 % = 25. Correcto.
- CA1c: aplicarTope(200,500)=100; (200,600)=0; (200,700)=0; (50,500)=50; (100,0)=100; (950,0)=600. totalPagadoDia: 22:59Z 1-dic = 23:59 Madrid 1-dic (no cuenta); 23:00Z 1-dic = 00:00 Madrid 2-dic (cuenta 100); 10:00Z 2-dic (cuenta 40); null (0). Total 140. Correcto.
- CA2: bici B-001 de 08:04Z a 08:50Z = 46 min; 50 x ceil(16/15) = 100; con 600 pagados hoy, tope 0. Control u5 sin pagos = 100. Correcto.
- CA3: reloj 23:10Z (00:10 Madrid 2-dic); inicio 22:24Z = 23:24 Madrid 1-dic; 46 min; 100 sin tope. Correcto.
- Datos de partida: ST-05 activa con 12 docks y 8 vehículos (quedan 4 libres; el design dice "caben 2", que es impreciso pero no afecta: los tests devuelven 1 o 2 vehículos). u1 y u5 sin bono; BON-01 u2 PLUS. P-001 patinete; B-001, B-002 y B-003 bicis en ST-01. Correcto.

## Emparejamiento CA → test (fallo sin código)
- CA1 → `[US-21] CA1 …` · falla: 200 ≠ 100 (importeCent sin tope). Correcto.
- CA1b → `[US-21] CA1b …` · falla: 100 ≠ 50. Correcto.
- CA1c → `[US-21] CA1c …` · falla: `aplicarTope is not a function`. Correcto.
- CA2 → `[US-21] CA2 …` · falla: 100 ≠ 0 en PRE-T1; el control PRE-T2 es correcto. Correcto.
- CA3 → `[US-21] CA3 …` · PASA sin código. Ver hallazgo.

## Alcance
- `git status --porcelain`: M docs/trabajo/historias-E3.md, M docs/trabajo/issues/US-21.md, M docs/trabajo/issues/US-25.md, ?? apps/api/test/e3-us-21.test.ts, ?? openspec/changes/us-21-tope-diario/. Todo dentro de los directorios permitidos. Sin cambios en package.json ni en código.
- `git diff --name-only main...HEAD`: vacío (la rama aún no tiene commits propios).
- No aplica revisión de UI (la historia no tiene UI).

## Siguiente paso
Corregir la spec (CA3 con caso positivo del mismo día de la devolución y su valor esperado) vía modify-spec y después ajustar el test de CA3. Los otros cuatro tests están bien y no hay que tocarlos.
