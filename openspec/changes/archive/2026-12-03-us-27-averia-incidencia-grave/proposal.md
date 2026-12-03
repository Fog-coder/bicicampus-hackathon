# Proposal

## Why

Una bici con los frenos rotos no puede aparecer como "disponible" (E4, objetivo del stakeholder). [US-26] (issue #75) ya registra las incidencias, pero no toca el vehículo. La historia [US-27] (issue #76) aplica R5 y R6 de E4: una incidencia `GRAVE` pone el vehículo en `AVERIADO` y una `LEVE` no cambia nada.

## What Changes

- Al registrar una incidencia `GRAVE` (`FRENOS`, `PINCHAZO`), el vehículo `DISPONIBLE` o `RESERVADO` pasa a `AVERIADO`; si estaba `RESERVADO`, la reserva `ACTIVA` deja de estar activa (estado `CADUCADA`, ver design).
- Una incidencia `GRAVE` sobre un vehículo `EN_USO` no corta el préstamo: sigue `EN_CURSO` y el vehículo `EN_USO`.
- Al devolver en una estación un vehículo con una incidencia `GRAVE` sin resolver, queda `AVERIADO` en esa estación en lugar de `DISPONIBLE`.
- Una incidencia `LEVE` no cambia el estado del vehículo ni la reserva, ni al devolver.
- Un vehículo `AVERIADO` por una incidencia no se reserva ni se desbloquea (`VEHICULO_NO_DISPONIBLE`, E2 R2).
- Sin endpoints nuevos ni cambios en `apps/web`.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `reporte-incidencias`: añade los efectos de R5 y R6 sobre el vehículo y la reserva al registrar una incidencia y la consecuencia sobre reservar y desbloquear.
- `devolucion-vehiculo`: el requisito "Finalizar el préstamo al devolver (R10)" admite que el vehículo quede `AVERIADO` en lugar de `DISPONIBLE` si tiene una incidencia `GRAVE` sin resolver.

## Impact

- `apps/api/src/domain/incidencias.ts` (dos funciones puras nuevas), `apps/api/src/routes/incidencias.ts` (transacción: `INSERT` de la incidencia + cambio de vehículo + anulación de reserva) y `apps/api/src/routes/prestamos.ts` (estado del vehículo al devolver en estación).
- Sin cambios en `schema.sql` ni en `seed.ts`; sin dependencias nuevas.
- Tests existentes revisados: ninguno se rompe (ver design).
