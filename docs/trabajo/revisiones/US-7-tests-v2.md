VEREDICTO: TESTS OK
Historia: US-7 · Spec: openspec/changes/us-7-desbloquear-vehiculo/specs/desbloqueo-vehiculo/spec.md · Vuelta: 2

## Hallazgos

Ninguno.

## Verificación

- Hallazgo 1 de v1 (spec): resuelto. El punto «Fuera de alcance» que decía BLOQUEADO y dejaba abiertas las opciones (a)/(b)/(c) ya no aparece; la línea 166 solo menciona la opción (b) acotada, coherente con CA15–CA17.
- Hallazgo 2 de v1 (spec): resuelto. R6 caso 2 (spec línea 100) incluye la condición «ningún Préstamo del vehículo con `inicio` ≥ `expiraEn`», igual que design decisión 8.
- Hallazgo 3 de v1 (tests): resuelto. CA1 (`e2-us-7.test.ts` l.97-111) compara la fila completa de `prestamo` con `toEqual` (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido). Las columnas coinciden con `schema.sql`.
- CA17 (fila USO2): spec y design coinciden. Spec «inicio 09:21 (>= expira_en 09:20)» = design `2026-12-01T08:21:00.000Z`. El test comprueba 2 filas, `PRE-T2` presente, usuarios u1 y u2, y `RES-T1` `CADUCADA`. Recorrido de R1–R6 a mano: pasa a 201.
- Emparejamiento: 19 `it` (CA1–CA17, CA12b, CA14b) = 19 escenarios `#### Scenario` de la spec, mismos ids. Sin huérfanos.
- Datos de partida contra `seed.ts`: P-002 batería 96 en ST-01, P-003 DISPONIBLE, P-017 = 20, P-018 = 19, B-060 AVERIADO, B-020/B-021 existen. Relojes 09:10, 09:15, 09:21, 09:23, 09:25 y 22:05 Madrid = 08:xxZ / 21:05Z correctos (UTC+1).
- Firmas: `validarDesbloqueo` y `generarCodigoPrestamo` coinciden con design. CA14b: secuencia 0×7,1 → `BC-AAAB`; 26..29 → `BC-0123`. Correcto.
- Fallo sin código: `npx vitest run apps/api/test/e2-us-7.test.ts` falla al cargar el fichero (`Cannot find module '../src/domain/prestamos.js'`), 0 tests ejecutados. Falla por falta de código, no por aserción.
- Alcance: `git status --porcelain` muestra `M docs/trabajo/historias-E2.md`, `?? apps/api/test/e2-us-7.test.ts`, `?? docs/trabajo/revisiones/US-7-tests-v1.md`, `?? openspec/changes/us-7-desbloquear-vehiculo/`. `git diff --name-only main...HEAD` vacío. Todo dentro de rutas permitidas. No se han instalado paquetes. Historia solo API, sin tests de UI.
- No se abre PR (orden de test-review).

## Notas no bloqueantes

- `.vitest/` existe (caché del runner y el JSON de este run). No aparece en `git status --porcelain`, así que no entra en ningún commit. No se ha borrado: `rm` no está en la lista de comandos permitidos a este revisor. Conviene eliminarlo a mano antes de cualquier commit.
- En `design.md` las decisiones van numeradas 1, 2, 3, 4, 8, 5, 6, 7 (la 8 aparece antes de la 5). No afecta a los tests ni a la spec.
- Veredicto con etiquetas del sistema: «Tests OK» = TESTS OK; «Los tests no reflejan la spec» = TESTS DO NOT MATCH SPEC; «Spec incorrecta o ambigua» = WRONG OR AMBIGUOUS SPEC.
