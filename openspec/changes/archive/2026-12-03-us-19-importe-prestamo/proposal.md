# Proposal

## Why

Hasta ahora nadie sabe cuánto cuesta un viaje (E3). La historia [US-19] (issue #60, épica `docs/epicas/E3.md`) pide calcular el importe del préstamo con la tarifa estándar al devolver el vehículo, (el historial de "Mi cuenta" con el importe pasa a US-25).

## What Changes

- Al devolver (`POST /api/prestamos/:id/devolver`) se calcula `importeCent` con la tarifa estándar (E3 R1) a partir de `minutos` ya redondeados hacia arriba, y se guardan y devuelven `importeCent`, `recargoCent` y `bonoAplicado` en el Prestamo.
- Función pura `calcularImporteBase(tipo, minutos)` en `apps/api/src/domain/tarifas.ts`.
- Fuera de esta historia (otras historias de E3): bono (US-20), tope diario (US-21), recargo por exceso (US-22), bloqueo (US-23), contratar bono (US-24), "Mi cuenta" e historial con importes (US-25, CA7). US-19 no tiene UI.

## Capabilities

### New Capabilities

- `tarifa-prestamo`: cálculo del importe estándar de un préstamo al devolver.

### Modified Capabilities

<!-- Ninguna: los campos nuevos de la respuesta de devolución se describen en la capacidad nueva; `devolucion-vehiculo` no cambia sus requisitos. -->

## Impact

- `apps/api`: tabla `prestamo` (columnas `importe_cent`, `recargo_cent`, `bono_aplicado`), `domain/tarifas.ts`, router de devolución.
- Sin dependencias nuevas.
