## Why

[US-5] (issue #38, épica E1, `docs/epicas/E1.md`, `## Wireframe orientativo`): el usuario necesita una pantalla para consultar estaciones y buscar vehículos sin usar la API.

## What Changes

- Capacidad nueva de UI `pantalla-estaciones`: lista de estaciones, filtros, lista "Vehículos" y ficha de estación en `apps/web/src/App.tsx`.
- No hay endpoints nuevos: consume `GET /api/estaciones`, `GET /api/estaciones/:id` y `GET /api/vehiculos` (specs `estaciones-disponibilidad`, `ficha-estacion`, `busqueda-vehiculos`).
- Fuera de alcance: selector "Usuario" de la cabecera (otras épicas), mapa, tiempo real.

## Capabilities

### New Capabilities
- `pantalla-estaciones`: vista web de estaciones, filtros de vehículos y ficha.

### Modified Capabilities
(ninguna)

## Impact

`apps/web/src/` y tests en `apps/web/src/test/`. Sin cambios en la API.
