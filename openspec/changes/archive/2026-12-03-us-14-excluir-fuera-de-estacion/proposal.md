# Proposal

## Why

CR1 (regla C4) e issue #69 ([US-14], modifica [US-1] issue #24, [US-6] issue #43 y [US-7] issue #44): un patinete dejado fuera de estación (`FUERA_DE_ESTACION`, [US-13]) no está en ningún dock, así que no debe ocupar dock, contar como disponible ni poder reservarse o desbloquearse.

## What Changes

- `GET /api/estaciones`: un vehículo `FUERA_DE_ESTACION` no cuenta como presente (`docksLibres` sube) y nunca suma en `bicisDisponibles` ni `patinetesDisponibles`.
- `POST /api/vehiculos/:id/reservar` y `POST /api/vehiculos/:id/desbloquear` sobre un vehículo `FUERA_DE_ESTACION` responden 409 `VEHICULO_NO_DISPONIBLE` (se hace explícito en R2 de ambas capacidades).
- Fuera de alcance: catálogo ([US-15]), recoger ([US-17]), recargo ([US-16]).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `estaciones-disponibilidad`: docks libres y disponibilidad excluyen `FUERA_DE_ESTACION`.
- `reserva-vehiculo`: R2 rechaza `FUERA_DE_ESTACION`.
- `desbloqueo-vehiculo`: R2 rechaza `FUERA_DE_ESTACION`.

## Impact

`apps/api/src/domain/estaciones.ts` (`calcularDisponibilidad`: no cuenta `FUERA_DE_ESTACION` como presente) y, si hace falta, `apps/api/src/routes/estaciones.ts`. `validarReserva` y `validarDesbloqueo` ya rechazan todo estado distinto de `DISPONIBLE` (y `RESERVADO` propio): solo se añaden tests. Sin UI.
