VEREDICTO: WRONG OR AMBIGUOUS SPEC
Historia: US-20 · Spec: openspec/changes/us-20-aplicar-bono/specs/tarifa-prestamo/spec.md · Vuelta: 1
## Hallazgos
- CA6 · openspec/changes/us-20-aplicar-bono/specs/tarifa-prestamo/spec.md:93 · el paréntesis "(sin bono serían 150)" es un dato erróneo: 90 minutos de bici sin bono dan `50 * ceil((90 - 30) / 15)` = 200 céntimos → la spec debe decir "sin bono serían 200". El test (apps/api/test/e3-us-20.test.ts:123-134) no comprueba ese valor y sus expectativas (90 min, 100 céntimos, `PLUS`) son correctas según la fórmula de R2.

Notas (sin hallazgo):
- Los 8 tests de apps/api/test/e3-us-20.test.ts tienen su id CA1..CA8 en el nombre y cada uno corresponde a un escenario de la spec con los mismos datos y expectativas; las aserciones de fila (`importe_cent`, `bono_aplicado`) solo aparecen donde la spec las pide.
- Ejecutado `npx vitest run apps/api/test/e3-us-20.test.ts` sin código: 8 de 8 fallan (CA1, CA2, CA5-CA8 por importes y `bonoAplicado` incorrectos; CA3 y CA4 por `no such table: bono`).
- Alcance: `git diff --name-only main...HEAD` vacío; `git status` solo muestra `apps/api/test/e3-us-20.test.ts` y `openspec/changes/us-20-aplicar-bono/` (ambos dentro del alcance del ciclo).
- Datos de partida del design (B-001, B-002, P-001, P-002, ST-05 con 12 docks y 8 vehículos, u1-u3) coinciden con E1 y E3 y no requieren cambios.

Acción pedida a la spec: corregir la cifra de CA6 (200 en lugar de 150) mediante `modify-spec` del change; después volver a revisar los tests (no requieren cambios).
