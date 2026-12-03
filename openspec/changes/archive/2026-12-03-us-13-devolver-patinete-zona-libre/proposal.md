# Proposal

## Why

CR1 (reglas C2, C3, C6 y orden de validación) e issue #68 ([US-13], modifica [US-9], issue #46): las estaciones se llenan y los patinetes acaban tirados; se permite devolver un patinete en una zona `LIBRE`, se prohíbe en las `PROHIBIDA` y se limita a 3 devoluciones libres por usuario en una ventana móvil de 7×24 h.

## What Changes

- `POST /api/prestamos/:id/devolver` acepta `{ zonaId }` o `{ estacionId }`; `{}` sigue siendo 422 `VALIDATION_ERROR` (sustituye a US-9 CA10).
- Devolución en zona `LIBRE` de un patinete: préstamo `FINALIZADO`, patinete `FUERA_DE_ESTACION` con `zona_id`.
- Errores 409: `DEVOLUCION_LIBRE_NO_PERMITIDA` (bici), `ZONA_PROHIBIDA`, `DEVOLUCION_LIBRE_BLOQUEADA` (cuarta en 7×24 h).
- Orden: `NO_ES_TITULAR` → `DEVOLUCION_LIBRE_NO_PERMITIDA` → `ZONA_PROHIBIDA` → `DEVOLUCION_LIBRE_BLOQUEADA`; la devolución en estación mantiene R7 → R8 → R9.
- Fuera de alcance: recargo ([US-16], aplazada), excluir de disponibilidad y reserva ([US-14]), catálogo ([US-15]), recoger ([US-17]).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities
- `devolucion-vehiculo`: devolución libre en zona; orden de validación y entrada inválida.

## Impact

`apps/api/src/schema.sql` (estado `FUERA_DE_ESTACION`, `vehiculo.zona_id`, `prestamo.zona_destino_id`), `apps/api/src/domain/prestamos.ts` (funciones puras nuevas), `apps/api/src/routes/prestamos.ts` (ramificación por `zonaId`). Tests: se regenera US-9 CA10. Sin UI.
