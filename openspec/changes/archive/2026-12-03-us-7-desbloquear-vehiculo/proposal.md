# Proposal

## Why

E2 y [US-7] (issue #44): el USUARIO quiere desbloquear un vehículo, con o sin reserva previa, para empezar su viaje. Se crea el Préstamo con un código `BC-XXXX` único y se aplican las reglas R1 a R6 de E2 con el primer error según el orden de la tabla.

## What Changes

- Nuevo endpoint `POST /api/vehiculos/:id/desbloquear` (cabecera `X-Usuario-Id`, como en US-6): valida R1 a R6 en ese orden y devuelve el primer error.
- Si todo es válido: crea el `Prestamo` `EN_CURSO` con código `BC-` + 4 caracteres `[A-Z0-9]` único (reintento ante colisión), pasa el vehículo a `EN_USO` (y `estacion_id = NULL`, E1) y, si venía de una reserva propia, la pasa a `CONSUMIDA`.
- Una Reserva `ACTIVA` propia con `expiraEn` ya alcanzado se detecta al desbloquear (`RESERVA_CADUCADA`) sin necesidad de que haya corrido el mantenimiento; el desbloqueo fallido no modifica nada.
- Nueva capacidad: la reserva y el desbloqueo son endpoints y reglas distintos; `reserva-vehiculo` no cambia.

## Capabilities

### New Capabilities
- `desbloqueo-vehiculo`: desbloquear un vehículo e iniciar el préstamo (R1 a R6, creación del Prestamo, código `BC-XXXX`).

### Modified Capabilities

Ninguna. Reutiliza el modelo `usuario`/`reserva`/`prestamo` y la cabecera `X-Usuario-Id` de `reserva-vehiculo` sin cambiar su comportamiento.

## Impact

`apps/api/src/domain/prestamos.ts` (funciones puras nuevas, reutilizando `dentroDeHorario` y `UMBRAL_BATERIA_RESERVA` de `domain/reservas.ts`), `apps/api/src/routes/prestamos.ts` y `apps/api/src/app.ts` (montaje del router). Sin cambios en `schema.sql` ni en UI (US-11).
