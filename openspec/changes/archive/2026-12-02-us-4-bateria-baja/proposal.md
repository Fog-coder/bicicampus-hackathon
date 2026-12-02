# Proposal

## Why

E1 R6 y [US-4]: el usuario debe ver qué patinetes tienen batería baja (< 20 %) para no elegir uno que no puede reservar.

## What Changes

- Cada vehículo de `GET /api/vehiculos` añade `reservable` (boolean) y `marca` (`"batería baja"` o `null`).
- El umbral es 20: batería < 20 => `reservable = false` y `marca = "batería baja"`; los patinetes con batería baja siguen apareciendo en la lista.
- Sin cambios en los CA de US-3 (los tests comparan con `toMatchObject`).

## Capabilities

### New Capabilities

### Modified Capabilities
- `busqueda-vehiculos`: la forma del vehículo gana `reservable` y `marca`.

## Impact

`apps/api/src/domain/vehiculos.ts` (función pura nueva) y `apps/api/src/routes/vehiculos.ts`. La ficha de estación (`ficha-estacion`) no cambia.
