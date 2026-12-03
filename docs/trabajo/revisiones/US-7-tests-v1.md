VEREDICTO: WRONG OR AMBIGUOUS SPEC
Historia: US-7 · Spec: openspec/changes/us-7-desbloquear-vehiculo/specs/desbloqueo-vehiculo/spec.md · Vuelta: 1

## Hallazgos
- Spec · openspec/changes/us-7-desbloquear-vehiculo/specs/desbloqueo-vehiculo/spec.md:162-165 · «Fuera de alcance», punto 1, sigue marcado «BLOQUEADO», dice «Sin escenario» y deja abiertas las opciones (a)/(b)/(c) sobre desbloquear tras el mantenimiento, pero CA15 ya cubre ese caso y el cuerpo de R6 caso 2 (línea 101) fija la opción (b) → retirar o resolver el punto para que la spec no se contradiga.
- Spec · openspec/changes/us-7-desbloquear-vehiculo/specs/desbloqueo-vehiculo/spec.md:101 (R6 caso 2) · el cuerpo solo quita la regla cuando otra persona reserva o cuando el mismo usuario vuelve a reservar; la salida por Préstamo posterior a `expiraEn` (design decisión 8) aparece solo en «Fuera de alcance» (línea 160). Con el texto actual, u1 seguiría bloqueado después de que u2 use y devuelva el vehículo, lo que contradice la línea 160 → añadir al cuerpo de R6 la condición «ningún Préstamo del vehículo con inicio ≥ expiraEn» y, si se quiere, un escenario.
- CA1 · apps/api/test/e2-us-7.test.ts:91-97 · la fila de `prestamo` solo se compara en 5 columnas (codigo, vehiculo_id, usuario_id, estacion_origen_id, estado); no se comprueba `id`, `inicio`, `estacion_destino_id`, `fin`, `minutos` ni `excedido` → la spec pide «la tabla prestamo contiene exactamente esa fila». Hallazgo de tests, pendiente de corregir cuando la spec esté cerrada.

## Verificación

Emparejamiento CA ↔ test (todos por id en el nombre de `it`):
- CA1 (l.72), CA2 (l.103), CA3 (l.125), CA4 (l.137), CA5 (l.146), CA6 (l.156), CA7 (l.165), CA8 (l.177), CA9 (l.187), CA10 (l.199), CA11 (l.208), CA12 (l.219), CA13 (l.232), CA14 (l.242), CA15 (l.259), CA16 (l.272), CA12b (l.289), CA14b (l.306). Sin test huérfano.
- Datos de partida comprobados contra `apps/api/src/seed.ts` y `schema.sql`: B-060 AVERIADO; B-001/B-002/B-003 y P-002/P-003 en ST-01 DISPONIBLE; P-017 batería 20, P-018 batería 19; B-020/B-021 existen (FK ok); columnas de `reserva` y `prestamo` coinciden con las filas extra del design.
- Relojes: 09:10, 09:15, 09:21, 09:23 y 22:05 en Europe/Madrid son correctos (martes 1-dic-2026, UTC+1). `estaBloqueado` con los dos excesos de u3 (25 y 30-nov) da bloqueo a las 09:10 del 1-dic, como espera CA7.
- Códigos: `FUERA_DE_SERVICIO`, `VEHICULO_NO_DISPONIBLE`, `USUARIO_BLOQUEADO`, `PRESTAMO_ACTIVO`, `BATERIA_INSUFICIENTE`, `RESERVA_CADUCADA` coinciden con spec y design. Convención 409 con `code` y `message` no vacío comprobada por `esperarError409`.
- Límite de caducidad CA12b: 08:19:59.999Z → null y 08:20:00.000Z → `RESERVA_CADUCADA`, coherente con `now >= expiraEn`.
- Código de préstamo CA14b: con la secuencia 0×7,1 se obtiene `BC-AAAB`, y con 26..29 se obtiene `BC-0123`; ambos cuadran con el alfabeto `A-Z0-9` del design.
- Firmas de `validarDesbloqueo` y `generarCodigoPrestamo` coinciden con el design.
- Controles negativos exigidos por la spec (CA3, CA7, CA9, CA12, CA15, CA16) están presentes en los tests.
- Fallo sin código: `npx vitest run apps/api/test/e2-us-7.test.ts` falla al cargar el fichero (`Cannot find module '../src/domain/prestamos.js'`), 0 tests ejecutados, ningún test pasa. El fallo es por falta de código y no por aserción.
- Alcance: `git status --porcelain` muestra `M docs/trabajo/historias-E2.md`, `?? apps/api/test/e2-us-7.test.ts`, `?? openspec/changes/us-7-desbloquear-vehiculo/` y `?? .vitest/`. `git diff --name-only main...HEAD` no devuelve nada. No hay cambios fuera de las rutas permitidas.
- No se han instalado paquetes. Historia solo API, sin tests de UI.

## Notas no bloqueantes
- `.vitest/` (caché del runner, también ya estaba en el snapshot inicial) no se puede borrar con los comandos permitidos. Hay que eliminarlo a mano antes de cualquier commit; no debe entrar en la PR.
- Los escenarios negativos CA4, CA5, CA6, CA8, CA10 y CA13 no comprueban que no se escriba nada (sin Préstamo ni cambios de estado). La spec no lo pide para ellos, así que no es hallazgo; el DEV puede decidir añadirlo.
- El veredicto usa las etiquetas del sistema. Equivalencias: «Tests OK» = TESTS OK; «Los tests no reflejan la spec» = TESTS DO NOT MATCH SPEC; «Spec incorrecta o ambigua» = WRONG OR AMBIGUOUS SPEC.
- Motivo del veredicto: los dos primeros hallazgos son de spec y tienen prioridad sobre el de tests. Tras corregir la spec (retirar el punto BLOQUEADO y completar R6 caso 2), el hallazgo de CA1 bastará para devolver TESTS DO NOT MATCH SPEC hasta que se amplíe la comprobación de la fila.
- No se abre PR (orden del ciclo de test-review).
