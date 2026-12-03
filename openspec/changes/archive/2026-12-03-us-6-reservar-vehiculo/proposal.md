# Proposal

## Why

E2 y [US-6]: el USUARIO quiere reservar un vehículo durante 10 minutos para tenerlo asegurado hasta llegar a la estación, con las reglas R1 a R5 de E2 y un error claro y específico cuando una falla.

## What Changes

- Nuevo endpoint `POST /api/vehiculos/:id/reservar`: valida R1 (horario 07:00 a 22:00), R2 (vehículo DISPONIBLE), R3 (usuario bloqueado), R4 (una sola reserva o préstamo) y R5 (batería ≥ 20 % en patinetes), en ese orden; devuelve el primer error.
- Si todo es válido: crea una `Reserva` ACTIVA de 10 minutos y pasa el vehículo a RESERVADO.
- Modelo de datos compartido con US-7 a US-10: tablas `usuario`, `reserva` y `prestamo` en `schema.sql` y usuarios semilla u1 a u5.
- Identificación del usuario de demo con la cabecera `X-Usuario-Id` (sin login).
- Primer router que usa el reloj `now` de `createApp`.

## Capabilities

### New Capabilities
- `reserva-vehiculo`: reservar un vehículo (R1 a R5, creación de la Reserva).

### Modified Capabilities

Ninguna. `reservable` de `busqueda-vehiculos` no cambia en US-6 (E2 lo ampliará con el estado en otra historia).

## Impact

`apps/api/src/schema.sql` (tablas nuevas), `apps/api/src/seed.ts` (usuarios), `apps/api/src/domain/reservas.ts` (funciones puras), `apps/api/src/routes/reservas.ts` y `apps/api/src/app.ts` (montaje del router). Sin cambios en UI (US-11).
