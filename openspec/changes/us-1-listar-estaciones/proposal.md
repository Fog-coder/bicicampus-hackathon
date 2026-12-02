# Proposal

## Why

El usuario necesita saber dónde coger o dejar un vehículo: cuántas bicis, patinetes y docks libres hay en cada estación del campus (épica E1, [US-1], issue #24).

## What Changes

- Nuevo endpoint `GET /estaciones` que lista las estaciones activas con bicis y patinetes disponibles, docks libres y semáforo.
- Reglas de negocio E1 R1, R2, R3, R4 y R7 como funciones puras.

## Capabilities

### New Capabilities
- `estaciones-disponibilidad`: listado de estaciones activas con disponibilidad, docks libres, semáforo y orden por nombre.

### Modified Capabilities

## Impact

- `apps/api`: ruta `GET /estaciones`, función pura en `apps/api/src/domain`, datos semilla de E1.
- Sin cambios en `apps/web` en esta spec. Ficha de estación y búsqueda de vehículos quedan para otras historias.
