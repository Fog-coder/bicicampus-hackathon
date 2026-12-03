# Cambios de requisitos

## CR1 (en curso)

Registro parcial; se completa al cerrar el CR con el coste final.

- US-12 (#57, nueva, PR #67): spec nueva `zonas`.
- US-13 (#68, modifica US-9 / #46, PR #73): delta sobre `devolucion-vehiculo`.
- Tests obsoletos: `[US-9] CA10` (sin `estacionId` → `VALIDATION_ERROR`) retirado de `apps/api/test/e2-us-9.test.ts`; lo sustituye `[US-13] CA11`.
- Tests ajustados sin cambio de criterio: `[US-7] CA1` (`toEqual` → `toMatchObject`) por la columna `prestamo.zona_destino_id`.
- US-14 (#69, modifica US-1/#24, US-6/#43, US-7/#44, PR #84): deltas sobre `estaciones-disponibilidad`, `reserva-vehiculo` y `desbloqueo-vehiculo`; sin tests obsoletos ni modificados; CA3 y CA4 son de regresión (pasan sin código por decisión de la puerta 2).
- US-15 (#70, modifica US-3/#26 y US-4, PR #87): delta sobre `busqueda-vehiculos` con CA1–CA5; CA5 (`reservable = false` fuera de estación) añadido por la persona en la puerta 2; sin tests obsoletos ni modificados.
