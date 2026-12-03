VEREDICTO: APPROVED
Historia: US-9 · Spec: openspec/changes/us-9-devolver-vehiculo/specs/devolucion-vehiculo/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

Notas de comprobación (no son hallazgos):
- Tests: `npx vitest run apps/api/test/e2-us-9.test.ts` → 12/12 pasan. `npm test` → API 83/83, web 11/11. `npx tsc -p apps/api/tsconfig.json --noEmit` sin errores. No hay cambios en `apps/web/`, así que no aplica `tsc` de web.
- Alcance: `git status --porcelain` muestra solo `apps/api/src/domain/prestamos.ts`, `apps/api/src/routes/prestamos.ts`, `apps/api/test/e2-us-9.test.ts`, `docs/trabajo/revisiones/` y `openspec/changes/us-9-devolver-vehiculo/`. `git diff --name-only main...HEAD` vacío (la rama aún no tiene commits propios).
- Contrato: ruta `POST /api/prestamos/:id/devolver`, cuerpo `{ estacionId }` validado con zod, cabecera `X-Usuario-Id`, 200 con los campos del design, 409 con `{ code, message }` y los códigos `NO_ES_TITULAR`, `ESTACION_NO_OPERATIVA`, `ESTACION_LLENA` idénticos a E2 R7–R9, 422 `VALIDATION_ERROR` para entrada inválida. Mensajes en castellano y no vacíos.
- Reglas: orden R7 → R8 → R9 en la función pura `validarDevolucion`; `calcularMinutos` con `Math.ceil` sobre milisegundos; `docksLibres` = capacidad menos vehículos `DISPONIBLE`/`RESERVADO`/`AVERIADO` (E1 R2); la validación de entrada y las comprobaciones ocurren antes de cualquier escritura; la escritura va en una transacción; `excedido` no se toca (US-10); no hay restricción horaria (CA8).
- Sin SQL concatenado: todas las consultas usan parámetros. Sin secretos.
- Nota de la nota del code-writer (404 NOT_FOUND cuando el préstamo no está `EN_CURSO`): no choca con la spec, que no fija ningún escenario ni código para ese caso, y coincide con la convención de US-6/US-7 para recurso no encontrado (decisión de `.claude/memory/decisiones.md`, 2026-12-03, US-6 código). Se deja anotado para el DEV porque la regla general de E2 y de la spec pide 409 para errores de negocio y un préstamo ya `FINALIZADO` podría considerarse uno; no bloquea esta historia.
- Fuera de alcance: `docs/epicas/CR1.md` define un orden de devolución distinto (devolución libre, zonas prohibidas) para un change posterior; no afecta a US-9 tal como está especificada.
