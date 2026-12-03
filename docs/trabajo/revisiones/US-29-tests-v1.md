VEREDICTO: TESTS DO NOT MATCH SPEC
Historia: US-29 · Spec: openspec/changes/us-29-cola-incidencias/specs/ (reporte-incidencias y pantalla-cola-incidencias) · Vuelta: 1
## Hallazgos
- Alcance · `.claude/launch.json` (untracked, `git status --porcelain`) · fichero fuera de `apps/api/test/`, `apps/web/src/test/`, `openspec/` y `docs/trabajo/` → debe quedar fuera del cambio (retirarlo del árbol o moverlo fuera de esta rama); la regla de alcance del test-creator lo marca como hallazgo aunque venga de la configuración local
- Función pura `ordenarCola` · `apps/api/test/e4-us-29.test.ts:135` (fin del fichero) · no hay prueba unitaria de `ordenarCola`, que `design.md` (§ Función pura) exige con los dos conjuntos de valores de CA3 y CA4 → añadir un `describe` unitario al estilo de `[US-26] unidad ...` en `e4-us-26.test.ts`, con nombre `[US-29] unidad ordenarCola ...`, que compruebe `[LEVE 30-nov, GRAVE 29-nov, GRAVE 1-dic]` → `[GRAVE 29-nov, GRAVE 1-dic, LEVE 30-nov]` y `[LEVE 29-nov, GRAVE 1-dic]` → `[GRAVE 1-dic, LEVE 29-nov]`, y que no muta la entrada

## Emparejamiento CA
- CA1 · api `e4-us-29.test.ts:35` · cola con el dato semilla (INC-01, todos los campos) · OK
- CA2 · api `:56` · filtro por estado con control ABIERTA · OK
- CA3 · api `:72` · orden GRAVE antes que LEVE, antigüedad ascendente · OK
- CA4 · api `:84` · LEVE antigua tras GRAVE reciente (B-005 al final) · OK
- CA5 · api `:96` · USUARIO recibe 409 ROL_NO_AUTORIZADO, control u4 200 · OK
- CA6 · api `:110` · GESTOR recibe 409 ROL_NO_AUTORIZADO · OK
- CA7 · api `:122` · estado CERRADA da 422 VALIDATION_ERROR, control 200 · OK
- CA8 · web `apps/web/src/test/e4-us-29.test.tsx:41` · sección "Cola del operario" con u4, 2 filas, campos, botón "Tomar", llamada con `X-Usuario-Id: u4` · OK

## Comprobaciones
- Sin código: `npx vitest run apps/api/test/e4-us-29.test.ts` → 7/7 fallan (404 en lugar de 200/409/422). `npx vitest run --root apps/web src/test/e4-us-29.test.tsx` → 1/1 falla (no existe la región "Cola del operario"). Ningún test pasa sin código.
- Datos: `INC-01` y el usuario u4 `OPERARIO` existen en `seed.ts`; B-003, B-004, B-005 y B-060 existen como vehículos (FK de `incidencia` cumplida); `schema.sql` tiene las columnas que usa el INSERT de los escenarios.
- Fechas: INC-T2 `2026-12-01T08:10Z` = 09:10 Madrid; INC-T3 `2026-11-29T08:00Z` = 09:00 Madrid, 1 h antes que INC-01: coherente con design y spec.
- UI: `afterEach(cleanup)` presente; `fetch` mockeado con los JSON de design (INC-01 e INC-T1); consultas por rol, label y texto; sin `testId` inventados; no se han instalado paquetes (sin cambios en `package.json`).
- Diferencias menores con design, no bloquean: el test usa `vi.spyOn(globalThis, 'fetch')` en lugar de `vi.stubGlobal` y `fireEvent.change` en lugar de `user-event`/`selectOptions`; el resultado es equivalente y la spec no los fija.

## Notas (no son hallazgos)
- `git diff --name-only main...HEAD` lista ficheros de US-16, US-22 y US-28 (PR #89–#91): la rama contiene esos commits y la `main` local no los tiene. Es un problema de referencia base, no de los tests de US-29. Los ficheros propios de la historia son solo los untracked de `apps/api/test/`, `apps/web/src/test/` y `openspec/changes/us-29-cola-incidencias/`.
- Convención de nombre: se usa `US-29-tests-v1.md` según las revisiones existentes (no `us-29-v1.md`).
