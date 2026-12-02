## Why

La épica E1 pide que cualquiera pueda buscar un vehículo concreto por tipo, estación, disponibilidad o batería ([US-3], issue #26). Hoy solo hay listado y ficha de estaciones.

## What Changes

- Nuevo endpoint `GET /api/vehiculos` con filtros combinables con Y: `tipo`, `estacionId`, `soloDisponibles`, `bateriaMin`.
- Nueva función pura `filtrarVehiculos` en `apps/api/src/domain/vehiculos.ts`.
- Nuevo router `apps/api/src/routes/vehiculos.ts`, montado en `app.ts`. No se tocan `schema.sql`, `seed.ts` ni `domain/estaciones.ts`.

## Capabilities

### New Capabilities

- `busqueda-vehiculos`: búsqueda de vehículos con filtros combinables (E1 R1, R5, R7).

### Modified Capabilities

(ninguna)

## Impact

- API: `apps/api/src/routes/vehiculos.ts` (nuevo), `apps/api/src/domain/vehiculos.ts` (nuevo), `apps/api/src/app.ts` (un `app.use`).
