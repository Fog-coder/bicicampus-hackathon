# Proposal

## Why

La épica E1 pide que el usuario pueda ver el detalle de una estación con sus vehículos para elegir uno concreto ([US-2], issue #25). US-1 ya está implementada (`openspec/specs/estaciones-disponibilidad/spec.md`) con el listado y la función `calcularDisponibilidad`; falta la ficha.

## What Changes

- Nuevo endpoint `GET /api/estaciones/:id` que devuelve la estación con su disponibilidad y sus vehículos ordenados por id.
- 404 para estaciones inactivas (E1 R1) o inexistentes.
- Reutiliza sin cambios el esquema SQLite, `seed` y `calcularDisponibilidad` ya existentes.

## Capabilities

### New Capabilities
- `ficha-estacion`: detalle de una estación (disponibilidad y vehículos) y su 404.

### Modified Capabilities

## Impact

- `apps/api/src/routes/estaciones.ts`: nueva ruta. Sin cambios de esquema ni de dominio.
