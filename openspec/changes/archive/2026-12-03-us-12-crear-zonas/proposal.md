# Proposal

## Why

CR1 (regla C1) e issue #57 ([US-12]): el GESTOR quiere crear zonas `LIBRE` o `PROHIBIDA` para delimitar dónde se pueden dejar los patinetes fuera de estación. Las historias [US-13] a [US-17] dependen de que existan las zonas Z-01, Z-02 y Z-03.

## What Changes

- Nueva entidad `Zona { id, nombre, tipo: LIBRE | PROHIBIDA }` con tres zonas sembradas (Z-01, Z-02, Z-03).
- Nuevo `GET /api/zonas` (lista) y `POST /api/zonas` (crear; cabecera `X-Usuario-Id`, solo GESTOR).
- Rol distinto de GESTOR: 409 `ROL_NO_AUTORIZADO`. Tipo inválido: 422 `VALIDATION_ERROR`.
- Fuera de alcance: devolver en zona ([US-13]), estado `FUERA_DE_ESTACION` ([US-14], [US-15]), recargo ([US-16]), recoger ([US-17]).

## Capabilities

### New Capabilities
- `zonas`: catálogo de zonas y su creación por el GESTOR (C1).

### Modified Capabilities

Ninguna.

## Impact

`apps/api/src/schema.sql` (tabla `zona`), `apps/api/src/seed.ts` (tres zonas), `apps/api/src/domain/zonas.ts` (función pura), `apps/api/src/routes/zonas.ts` (rutas nuevas) y su montaje en `createApp`. Sin UI.
