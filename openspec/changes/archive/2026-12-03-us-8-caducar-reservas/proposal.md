# Proposal

## Why

La épica E2 (R6) pide que una reserva no desbloqueada en 10 minutos caduque y el vehículo vuelva a `DISPONIBLE`. Hoy [US-6] crea la reserva y [US-7] detecta la reserva vencida al desbloquear, pero nada la caduca de forma efectiva: el vehículo queda `RESERVADO` para siempre y nadie más puede reservarlo. Historia [US-8], issue #45.

## What Changes

- Nuevo proceso de mantenimiento, ejecutable con el reloj inyectado, que pasa a `CADUCADA` las Reservas `ACTIVA` con `now >= expiraEn` y devuelve sus vehículos a `DISPONIBLE`.
- Endpoint `POST /api/mantenimiento/ejecutar` (sin cron externo, como pide E2 R12) y función pura `reservasACaducar`.
- No cambia el comportamiento de `reserva-vehiculo` ni `desbloqueo-vehiculo`: los escenarios CA2 y CA5 de [US-8] los ejercitan de extremo a extremo.

## Capabilities

### New Capabilities
- `mantenimiento-reservas`: proceso de mantenimiento que caduca reservas vencidas y libera el vehículo (E2 R6).

### Modified Capabilities

## Impact

- `apps/api/src/domain/reservas.ts` (función pura), un router nuevo montado en `createApp`, tabla `reserva` y `vehiculo`. Sin dependencias nuevas.
- Fuera de alcance de esta historia: el marcado `excedido` de préstamos de más de 4 h por el mantenimiento (E2 R12), que ningún criterio de [US-8] cubre.
