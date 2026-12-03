# Proposal

## Why

E2 y [US-10] (issue #47): al devolver, la batería del patinete baja con el uso (R11) y el préstamo de más de 4 h se marca `excedido` (R12), también por el proceso de mantenimiento sin esperar a la devolución. [US-9] dejó ambas reglas fuera; [US-8] dejó fuera el marcado `excedido` del mantenimiento (decisión del 2026-12-03).

## What Changes

- `POST /api/prestamos/:id/devolver`: al finalizar, si el vehículo es PATINETE su `bateria` baja `⌊minutos/3⌋` con mínimo 0; la bici no cambia. El Prestamo queda con `excedido = true` si `minutos > 240`.
- `POST /api/mantenimiento/ejecutar`: además de caducar reservas, marca `excedido = true` los préstamos `EN_CURSO` con duración > 4 h, sin finalizarlos. La respuesta no cambia (`{ reservasCaducadas }`).
- Funciones puras nuevas: `bateriaTrasDevolucion`, `superaLimite`, `prestamosAExceder`.
- Fuera de alcance: recargo y penalización (E3), UI (US-11).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities
- `devolucion-vehiculo`: se añade batería (R11) y exceso (R12) a la devolución.
- `mantenimiento-reservas`: se añade el marcado `excedido` de préstamos en curso (R12).

## Impact

`apps/api/src/domain/prestamos.ts` (funciones puras nuevas), `apps/api/src/routes/prestamos.ts` y `apps/api/src/routes/mantenimiento.ts`. Sin cambios en `schema.sql` (`vehiculo.bateria` y `prestamo.excedido` ya existen).
