# Proposal

## Why

Hoy no hay forma de avisar de un problema en un vehículo (E4, objetivo "Reportar una incidencia sobre un vehículo"). La historia [US-26] (issue #75) añade el alta de incidencias con sus reglas R1 a R4 y deja creada la tabla `incidencia` que usarán US-27 a US-32 (efectos sobre el vehículo, cola del operario, ciclo de vida, panel).

## What Changes

- Nuevo endpoint `POST /api/vehiculos/:id/incidencias` (cabecera `X-Usuario-Id`, cuerpo `{ tipo, descripcion }`) que registra una incidencia `ABIERTA` con su gravedad derivada del tipo.
- Validación R1 (descripción 5 a 200 caracteres), R2 (`BATERIA` solo en patinetes), R3 (sin duplicada sin resolver del mismo usuario, vehículo y tipo) y R4 (máximo 5 por usuario y día natural en `Europe/Madrid`) con los códigos de la épica.
- Tabla `incidencia` en `schema.sql` y la incidencia semilla de B-060 en `seed(db)`.
- Sin efectos sobre el estado del vehículo, reservas ni préstamos (R5 a R7: US-27 y US-28).

## Capabilities

### New Capabilities

- `reporte-incidencias`: alta de incidencias sobre un vehículo, con tipo, gravedad derivada y las reglas R1 a R4 de E4.

### Modified Capabilities

(ninguna)

## Impact

- `apps/api/src/schema.sql` (tabla `incidencia`), `apps/api/src/seed.ts` (incidencia semilla), `apps/api/src/domain/incidencias.ts` (funciones puras), `apps/api/src/routes/incidencias.ts` (router) y su montaje en `apps/api/src/app.ts`.
- Sin dependencias nuevas ni cambios en `apps/web`.
