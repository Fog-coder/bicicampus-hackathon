# Proposal

## Why

E2 y [US-9] (issue #46): el USUARIO quiere devolver el vehículo en una estación para terminar su préstamo. Se aplican R7 (titular), R8 (estación operativa), R9 (dock libre) y R10 (cierre del préstamo y cálculo de minutos) de E2, con el primer error según el orden de la tabla.

## What Changes

- Nuevo endpoint `POST /api/prestamos/:id/devolver` (cabecera `X-Usuario-Id`, cuerpo `{ estacionId }`): valida el cuerpo y R7, R8, R9 en ese orden y devuelve el primer error.
- Si todo es válido: el Prestamo pasa a `FINALIZADO` con `fin = now`, `estacionDestinoId` y `minutos` (redondeo hacia arriba), y el vehículo pasa a `DISPONIBLE` en esa estación.
- Se puede devolver a cualquier hora (sin R1).
- Fuera de alcance: batería (R11) y exceso de 4 h (R12), que son [US-10]; el importe es E3.

## Capabilities

### New Capabilities
- `devolucion-vehiculo`: devolver un vehículo y finalizar el préstamo (R7 a R10).

### Modified Capabilities

Ninguna. Reutiliza `prestamo`, `vehiculo`, la cabecera `X-Usuario-Id` y la regla de docks libres de E1 R2.

## Impact

`apps/api/src/domain/prestamos.ts` (funciones puras nuevas), `apps/api/src/routes/prestamos.ts` (ruta nueva). Sin cambios en `schema.sql` ni en UI (US-11).
