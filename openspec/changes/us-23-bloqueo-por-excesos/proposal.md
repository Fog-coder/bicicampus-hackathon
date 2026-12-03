## Why

Épica E3 (`docs/epicas/E3.md`), historia [US-23] (issue #64), regla R5: 2 préstamos `excedido` en 30 días bloquean al usuario 7 días, contados desde la hora del segundo exceso; E2 R3: un usuario bloqueado no puede reservar ni desbloquear (`USUARIO_BLOQUEADO`). La regla ya existe a medias: `estaBloqueado(excesos, now)` (`domain/usuarios.ts`, de US-6) devuelve solo un booleano y lo usan `reservas.ts` y `prestamos.ts`. Falta el instante de fin del bloqueo (CA1 lo exige: "hasta el 27-nov a la misma hora") y que "Mi cuenta" (US-25, R9) pueda mostrarlo.

## What Changes

- Nueva capacidad `bloqueo-usuario` (no existía spec: las specs `reserva-vehiculo` y `desbloqueo-vehiculo` solo citan `estaBloqueado`).
- Función pura `calcularBloqueo(excesos, now)` → `{ bloqueado, hasta }`; `estaBloqueado` pasa a delegar en ella (misma firma).
- Se corrige el límite inferior del intervalo: el bloqueo empieza en el instante del segundo exceso (hoy `estaBloqueado` no bloquea en ese instante exacto).
- Solo API. El CA5 de la historia (UI "Mi cuenta") pasa a US-25 como CA9 por decisión del DEV. CA2 es un test de regresión aceptado (pasa sin código).

## Impact

`apps/api/src/domain/usuarios.ts` (y, opcionalmente, nada más: las rutas siguen llamando a `estaBloqueado`). Sin endpoints, columnas ni datos semilla nuevos.
