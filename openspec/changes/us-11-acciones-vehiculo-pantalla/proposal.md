# Proposal

## Why

E2 y [US-11] (issue #48): el USUARIO quiere reservar, desbloquear y devolver un vehículo desde la pantalla, sin usar la API a mano. La pantalla de [US-5] solo lista estaciones y vehículos; faltan la ficha del vehículo con sus acciones y el bloque "Tu préstamo".

## What Changes

- Ficha de vehículo con botones "Reservar 10 min" y "Desbloquear" que llaman a `POST /api/vehiculos/:id/reservar` y `POST /api/vehiculos/:id/desbloquear` (specs `reserva-vehiculo` y `desbloqueo-vehiculo`).
- Bloque "Tu préstamo <código>" con selector "Devolver en" y botón "Devolver" que llama a `POST /api/prestamos/:id/devolver` (spec `devolucion-vehiculo`).
- Avisos con el `code` del error de negocio (`BATERIA_INSUFICIENTE`, `ESTACION_LLENA`, etc.).
- El selector "Usuario de demo" pasa a tener los usuarios semilla u1 a u5 (por defecto u1) y su valor se envía en la cabecera `X-Usuario-Id`.
- Nuevo `GET /api/prestamos/en-curso` (cabecera `X-Usuario-Id`; 200 `{ "prestamo": Prestamo | null }`) para que "Tu préstamo" y su cronómetro aparezcan al abrir la pantalla y sobrevivan a recargas. Excepción consciente, decidida por el DEV, a «no hay endpoints nuevos» de la historia: el change cubre API y UI.
- Cronómetro `HH:MM:SS` del tiempo transcurrido en el bloque "Tu préstamo".

## Capabilities

### New Capabilities
- `pantalla-acciones-vehiculo`: acciones de reservar, desbloquear y devolver en la pantalla web.

### Modified Capabilities

- `devolucion-vehiculo`: se añade `GET /api/prestamos/en-curso` (delta ADDED).

Reutiliza la pantalla de `pantalla-estaciones` (`<App />`, lista "Lista de vehículos", lista de estaciones) sin cambiar su comportamiento.

## Impact

`apps/web/src/App.tsx` (y, si se separan, componentes nuevos en `apps/web/src/`), `apps/web/src/index.css`. `apps/api/src/routes/prestamos.ts` (nuevo `GET /prestamos/en-curso`). Tests en `apps/web/src/test/` y `apps/api`.
