VEREDICTO: TESTS OK
Historia: US-29 · Spec: openspec/changes/us-29-cola-incidencias/specs/ (reporte-incidencias y pantalla-cola-incidencias) · Vuelta: 2
## Hallazgos
Ninguno.

## Comprobaciones
- Hallazgo 2 de v1 resuelto: `apps/api/test/e4-us-29.test.ts:138-156` añade `describe('[US-29] Funciones puras de domain/incidencias')` con la prueba unitaria de `ordenarCola`. Cubre los dos conjuntos de `design.md` (`[LEVE 30-nov, GRAVE 29-nov, GRAVE 1-dic]` → `[GRAVE 29-nov, GRAVE 1-dic, LEVE 30-nov]` y `[LEVE 29-nov, GRAVE 1-dic]` → `[GRAVE 1-dic, LEVE 29-nov]`) y comprueba que la entrada no se muta.
- Hallazgo 1 de v1 (`.claude/launch.json`): `git status --porcelain` lo muestra como untracked, pero no pertenece a `git diff --name-only origin/main...HEAD` ni a ningún commit de la rama. Se ignora según la instrucción; no debe añadirse a ningún commit.
- Alcance: `git diff --name-only origin/main...HEAD` vacío (la rama no tiene commits propios sobre `origin/main`). Los ficheros nuevos están en `apps/api/test/`, `apps/web/src/test/`, `openspec/changes/us-29-cola-incidencias/` y `docs/trabajo/`. Sin cambios en `package.json`.
- Emparejamiento CA (id en el nombre de cada `it`):
  - CA1 · api `e4-us-29.test.ts:36` · dato semilla INC-01 con todos los campos · OK
  - CA2 · api `:57` · filtro por estado con control ABIERTA · OK
  - CA3 · api `:73` · orden GRAVE antes que LEVE, antigüedad ascendente · OK
  - CA4 · api `:85` · LEVE antigua tras GRAVE reciente (B-005 al final) · OK
  - CA5 · api `:97` · USUARIO recibe 409 ROL_NO_AUTORIZADO, control u4 200 · OK
  - CA6 · api `:111` · GESTOR recibe 409 ROL_NO_AUTORIZADO · OK
  - CA7 · api `:123` · estado CERRADA da 422 VALIDATION_ERROR, control 200 · OK
  - CA8 · web `e4-us-29.test.tsx:41` · sección "Cola del operario" con u4, 2 filas, campos, botón "Tomar", llamada con `X-Usuario-Id: u4` · OK
- Sin código (`npx vitest run apps/api/test/e4-us-29.test.ts`): 8/8 fallan. Los 7 CA fallan con 404 en lugar de 200/409/422; la unitaria falla con `ordenarCola is not a function`. Ninguno pasa.
- Sin código (`npx vitest run --root apps/web src/test/e4-us-29.test.tsx`): 1/1 falla (no existe la región "Cola del operario").
- Datos: `INC-T1..T4` y las fechas coinciden con la tabla de `design.md` (INC-T3 = 09:00 Madrid, anterior a INC-01). Mock de `fetch` con los dos JSON del design.
- UI: `afterEach(cleanup)` y `vi.restoreAllMocks()` presentes; consultas por rol, label y texto; sin `testId` inventados; la aserción de que no se hace petición de incidencias con u1 está.

## Notas (no son hallazgos)
- `design.md` menciona `user-event`/`selectOptions` y `vi.stubGlobal('fetch', …)`; el test usa `fireEvent.change` y `vi.spyOn(globalThis, 'fetch')`. La spec no fija el mecanismo y el resultado es equivalente: no bloquea.
- El mock de `/api/vehiculos` admite también la variante con query (`startsWith('/api/vehiculos?')`), más laxa que la URL exacta del design. Es inocuo, porque la lista de vehículos puede pedir filtros.
- La spec dice "con cualquier otro usuario de demo la sección no existe"; la CA8 solo comprueba el control con u1 (el usuario por defecto). Es lo que fija el CA, así que no es un hueco del test.
- Las dos pruebas de API importan `../src/domain/incidencias.js`, que no existe todavía; el fichero entero falla en la carga, no solo la unitaria. Es el rojo esperado sin código.
