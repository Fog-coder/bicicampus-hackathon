# Proposal

## Why

CR1 C4 deja los patinetes devueltos en zona libre como `FUERA_DE_ESTACION`, fuera de la flota reservable. Falta el camino de vuelta: el OPERARIO los recoge y los reintegra a una estación (CR1 C7, historia [US-17], issue #59).

## What Changes

- Nuevo endpoint `POST /api/vehiculos/:id/recoger` con `{ estacionId }`, solo para el rol `OPERARIO`.
- El vehículo `FUERA_DE_ESTACION` pasa a `DISPONIBLE` en la estación indicada, sin `zona_id`.
- Se aplican E2 R8 (`ESTACION_NO_OPERATIVA`) y R9 (`ESTACION_LLENA`) sobre la estación; rol incorrecto → `ROL_NO_AUTORIZADO`; vehículo en otro estado → `VEHICULO_NO_DISPONIBLE`; cuerpo sin `estacionId` → 422 `VALIDATION_ERROR`.

## Capabilities

### New Capabilities
- `recogida-vehiculo`: recogida por el operario de un vehículo fuera de estación y reintegración a una estación.

### Modified Capabilities

## Impact

- `apps/api/src/routes/vehiculos.ts` (nueva ruta, con base y reloj si hace falta), `apps/api/src/domain/` (función pura nueva). Sin cambios de esquema: `vehiculo.zona_id` y el estado `FUERA_DE_ESTACION` ya existen.
