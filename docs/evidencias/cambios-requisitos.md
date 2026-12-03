# Cambios de requisitos

## CR1

Origen: `docs/epicas/CR1.md` (zonas y devolución libre). Historias en `docs/trabajo/historias-CR1.md`.

- US-12 (#57, nueva, PR #67): spec nueva `zonas`.
- US-13 (#68, modifica US-9 / #46, PR #73): delta sobre `devolucion-vehiculo`.
- Tests obsoletos: `[US-9] CA10` (sin `estacionId` → `VALIDATION_ERROR`) retirado de `apps/api/test/e2-us-9.test.ts`; lo sustituye `[US-13] CA11`.
- Tests ajustados sin cambio de criterio: `[US-7] CA1` (`toEqual` → `toMatchObject`) por la columna `prestamo.zona_destino_id`.
- US-14 (#69, modifica US-1/#24, US-6/#43, US-7/#44, PR #84): deltas sobre `estaciones-disponibilidad`, `reserva-vehiculo` y `desbloqueo-vehiculo`; sin tests obsoletos ni modificados; CA3 y CA4 son de regresión (pasan sin código por decisión de la puerta 2).
- US-15 (#70, modifica US-3/#26 y US-4, PR #87): delta sobre `busqueda-vehiculos` con CA1–CA5; CA5 (`reservable = false` fuera de estación) añadido por la persona en la puerta 2; sin tests obsoletos ni modificados.
- US-17 (#59, nueva, PR #88): spec nueva `recogida-vehiculo` con CA1–CA7; CA6 (vehículo que no está FUERA_DE_ESTACION → 409) viene de la decisión 2 de la puerta 1; sin tests obsoletos ni modificados.
- US-16 (#58, nueva, PR #91): requisito ADDED «Recargo de la devolución libre (C5)» en `tarifa-prestamo`; aplazada en la puerta 1 y retomada a las 16:45; sin tests obsoletos ni modificados. Al fusionar con US-22 (recargo por exceso) y US-28 (sin cargo por avería grave), los recargos se suman (100 + 500 si la devolución libre además excede las 4 h) y R7 los deja a 0; la spec `tarifa-prestamo` lo recoge.

### Resumen del CR1

- **Historias nuevas:** US-12 (#57), US-16 (#58), US-17 (#59). **Modifican:** US-13 (#68, a US-9/#46), US-14 (#69, a US-1/#24, US-6/#43, US-7/#44) y US-15 (#70, a US-3/#26 y US-4).
- **Specs:** nuevas `zonas` y `recogida-vehiculo`; modificadas `devolucion-vehiculo`, `estaciones-disponibilidad`, `reserva-vehiculo`, `desbloqueo-vehiculo`, `busqueda-vehiculos` y `tarifa-prestamo`.
- **PR:** #67, #73, #84, #87, #88 y #91 (todas fusionadas).
- **Tests que cambiaron:** obsoleto `[US-9] CA10` (sustituido por `[US-13] CA11`); ajustado `[US-7] CA1`; nuevos `cr1-us-12` a `cr1-us-17`.
- **Vueltas de corrección:** historias 0; specs 4 (US-12 a US-15, por decisiones de la puerta 2); tests 1 (US-12, falso positivo); código 1 (US-17).
- **Coste del CR:** 17,25 − 8,48 = **8,77 $** (esta máquina).
- **Coste por historia del CR:** 8,77 $ / 6 historias ≈ **1,46 $**, en línea con E1 (1,40 $): el CR no necesitó otro sistema, solo `modify-spec` en lugar de `create-spec`.
- **Riesgo que se materializó:** US-16, US-22 y US-28 tocaban las mismas líneas del cálculo del importe en `routes/prestamos.ts`; se fusionaron en serie y el conflicto se resolvió a mano sumando los recargos.
