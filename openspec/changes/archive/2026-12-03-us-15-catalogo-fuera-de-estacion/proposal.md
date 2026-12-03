# Proposal

## Why

CR1 (regla C8, con C4) e issue #70 ([US-15], modifica [US-3], issue #26): un patinete dejado fuera de estación (`FUERA_DE_ESTACION`, [US-13]) debe verse en el catálogo con su zona, poder filtrarse por estado y no contar en `soloDisponibles`.

## What Changes

- `GET /api/vehiculos`: cada vehículo lleva `zonaId` (`null` si no está fuera de estación); los `FUERA_DE_ESTACION` (con `estacionId = null`) aparecen en la lista.
- Nuevo filtro `estado` (uno de los cinco estados); un valor inválido responde 422 `VALIDATION_ERROR`.
- `soloDisponibles=true` excluye `FUERA_DE_ESTACION` (ya ocurre por `estado = DISPONIBLE`).
- Un `FUERA_DE_ESTACION` sale con `reservable = false` aunque su batería permita reservar; la `marca` sigue la regla de [US-4] (CA5).
- Fuera de alcance: UI, recoger ([US-17]), recargo ([US-16]).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `busqueda-vehiculos`: requisitos «Listar vehículos de estaciones activas» (campo `zonaId`, fuera de estación visibles) y «Filtros por tipo, estación y disponibilidad» (filtro `estado`, validación) y «Reservabilidad y marca de batería baja» (`reservable = false` si `FUERA_DE_ESTACION`).

## Impact

`apps/api/src/routes/vehiculos.ts` (SELECT con `zona_id`, `LEFT JOIN`, esquema zod con `estado`) y `apps/api/src/domain/vehiculos.ts` (`Vehiculo.zonaId`, `FiltrosVehiculos.estado`, `filtrarVehiculos`). Sin cambios de esquema SQL.
