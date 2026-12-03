# Proposal

## Why

El operario debe ver qué tiene que arreglar primero (E4, objetivo del stakeholder). [US-26] y [US-27] ya registran incidencias y averían el vehículo, pero nadie puede consultarlas. La historia [US-29] (issue #78, épica E4, R8 y R10) añade la cola de incidencias para el `OPERARIO`, con filtro por estado y orden por gravedad y antigüedad, y su pantalla.

## What Changes

- Nuevo endpoint `GET /api/incidencias?estado=<ESTADO>`: solo `OPERARIO`; lista filtrada por estado, `GRAVE` primero y, dentro de cada gravedad, la más antigua primero.
- `ROL_NO_AUTORIZADO` (409) para `USUARIO` y `GESTOR`; `VALIDATION_ERROR` (422) para un `estado` fuera de `ABIERTA`, `EN_REPARACION`, `RESUELTA`.
- Pantalla `<App />`: sección "Cola del operario" visible con el usuario de demo `u4`, con las filas de la cola y un botón "Tomar" (sin acción en esta historia; la acción es [US-30]).
- Sin cambios en `schema.sql` ni en `seed.ts`.

## Capabilities

### New Capabilities

- `pantalla-cola-incidencias`: sección "Cola del operario" de la pantalla web.

### Modified Capabilities

- `reporte-incidencias`: añade la consulta de la cola (`GET /api/incidencias`).

## Impact

- `apps/api/src/routes/incidencias.ts` (ruta nueva) y `apps/api/src/domain/incidencias.ts` (función pura de orden); `apps/web/src/App.tsx` (sección nueva y rol en `USUARIOS`).
- Los tests web existentes (`e1-us-5`, `e2-us-11`, `App.test.tsx`) no se rompen: la sección y su `fetch` solo existen con `u4` seleccionado (ver design).
