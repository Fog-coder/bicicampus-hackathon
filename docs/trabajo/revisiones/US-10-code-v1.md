VEREDICTO: APPROVED
Historia: US-10 · Spec: openspec/changes/us-10-bateria-exceso/specs/devolucion-vehiculo/spec.md y openspec/changes/us-10-bateria-exceso/specs/mantenimiento-reservas/spec.md · Vuelta: 1
## Hallazgos
Sin hallazgos.

## Verificación
- `npx vitest run apps/api/test/e2-us-10.test.ts`: 12/12 en verde (CA1 a CA9b, con el id en cada nombre).
- `npx vitest run apps/api/test/e2-us-8.test.ts`: 6/6 en verde. `npx vitest run apps/api/test/e2-us-9.test.ts`: 12/12 en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.
- `npm test`: API 95/95 (10 ficheros) y web 11/11 (2 ficheros), en verde.
- `POST /api/mantenimiento/ejecutar` sigue respondiendo `200 { reservasCaducadas }` sin campos nuevos (routes/mantenimiento.ts:58); el test de US-8 compara el cuerpo completo y pasa.
- Alcance: `git status --porcelain` solo muestra ficheros en apps/api/src, apps/api/test, openspec/ y docs/trabajo/. `git diff --name-only main...HEAD` no devuelve nada (los cambios están sin commit en la rama).
- Funciones puras con la firma del design: `bateriaTrasDevolucion` (domain/prestamos.ts:87), `superaLimite` (:99, ms > 240 min, equivale a minutos > 240 con redondeo hacia arriba), `prestamosAExceder` (:104). Sin reloj interno: `now` se inyecta desde las rutas.
- Transacciones: el descuento de batería va en la misma transacción que el cierre del préstamo (routes/prestamos.ts:210-219). El marcado del mantenimiento va en su propia transacción y solo toca `excedido`.
- Seguridad: consultas con parámetros; no hay entradas nuevas ni secretos. Sin cambios en `apps/web/`, así que no aplica el estilo de UI ni tsc de web.

## Notas (no bloqueantes, fuera de Hallazgos)
- Spec devolucion-vehiculo, CA7, GIVEN (línea 63): aparece dos veces `inicio` (`05:00Z` y `04:30Z`). El WHEN/THEN (260 min) y el test corresponden a `04:30Z`. Pendiente: borrar `05:00Z` y dejar `04:30Z`. Esta revisión NO aplica el cambio, porque el reviewer no edita spec. Debe hacerlo quien corresponda antes de archivar el change.
- `routes/mantenimiento.ts` llama a `now()` dos veces (líneas 29 y 43). Es inocuo porque el reloj de los tests es fijo, pero se podría usar una sola lectura.
- Como el veredicto es APPROVED, la PR NO se ha abierto. Motivo: el open-pr archiva el change y commitea la spec, y la corrección de CA7 no está hecha. Falta aplicar esa corrección, y después se puede abrir la PR contra main con `Closes #47` (sin merge).
