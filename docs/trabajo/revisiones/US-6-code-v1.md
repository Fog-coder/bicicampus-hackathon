VEREDICTO: APPROVED
Historia: US-6 · Spec: openspec/changes/us-6-reservar-vehiculo/specs/reserva-vehiculo/spec.md · Vuelta: 1

## Hallazgos
Sin hallazgos.

## Verificación
- `npm test`: apps/api 46/46 en verde (6 ficheros); apps/web 11/11 en verde.
- `npm run build`: tsc de api y web, y vite build, sin errores.
- CA1 a CA15 emparejados con sus tests (`apps/api/test/e2-us-6.test.ts`) y con las rutas y funciones puras del código.
- Reglas R1 a R5 en el orden de la spec en `domain/reservas.ts` (`validarReserva`); el reloj se inyecta (`now()` en la ruta, `now` como parámetro en las funciones puras).
- `estaBloqueado` (`domain/usuarios.ts`): comprobar pares consecutivos es equivalente a comprobar todos los pares, porque el par que cumple sigue cumpliéndose con el segundo más reciente del grupo.
- Escritura de reserva y cambio de vehículo en una sola transacción (`better-sqlite3`); SQL con parámetros `?`; entrada validada con zod (cabecera y parámetros).
- Errores de negocio con `BusinessError(409, code, message)` y `{ code, message }`; códigos idénticos a E2.
- Sin dependencias nuevas (no hay cambios en `package.json`); sin cambios en `apps/web/`; sin mapa, GPS, login ni tiempo real.
- Mensajes de error en castellano.

## Notas (no bloqueantes)
- Fuera de la spec (que lo deja fuera de alcance), el code-writer añadió:
  - 422 `VALIDATION_ERROR` si falta la cabecera `X-Usuario-Id` o el usuario no existe. Es coherente con la decisión del equipo de `.claude/memory/decisiones.md` (validación sin código en la épica → 422 `VALIDATION_ERROR`) y con `routes/vehiculos.ts`. Aceptable. No está cubierto por ningún test ni CA.
  - 404 `NOT_FOUND` con cuerpo `{ code, message }` si el vehículo no existe. Es razonable. Difiere ligeramente de E1 (`GET /api/estaciones/:id` responde 404 sin cuerpo), pero el cuerpo de error es más útil y no contradice la spec. Aceptable.
  - Si el equipo quiere que estos casos sean contrato, deberían añadirse a la spec con un change posterior; no bloquean esta historia.
