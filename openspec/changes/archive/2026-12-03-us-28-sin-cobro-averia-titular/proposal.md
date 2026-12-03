# Proposal

## Why

Épica E4 (`docs/epicas/E4.md`), historia [US-28] (issue #77), regla R7 (primera frase): si el titular reporta una incidencia `GRAVE` mientras su préstamo está `EN_CURSO`, el viaje no se cobra (`importeCent = 0` y sin recargo). Hoy `POST /api/prestamos/:id/devolver` calcula siempre tarifa, bono y tope ([US-19] a [US-21]) y deja `recargoCent = 0` fijo, sin mirar la tabla `incidencia`.

## What Changes

- La devolución deja `importeCent = 0` y `recargoCent = 0` cuando existe una incidencia `GRAVE` del titular sobre el vehículo del préstamo creada desde el `inicio` del préstamo (sin importar si ya está `RESUELTA`). La regla va después del bono y del tope y prevalece sobre ellos y sobre el futuro recargo de [US-22].
- `bonoAplicado`, `minutos` y `excedido` no cambian.
- Una incidencia `LEVE`, de otra persona, de otro vehículo o anterior al préstamo no anula el cobro.
- Capacidad afectada: `tarifa-prestamo` (requisito añadido con `modify-spec`; sin cambios de esquema, de datos semilla ni de contrato HTTP).
- Solo API.

## Capabilities

### New Capabilities

(ninguna)

### Modified Capabilities

- `tarifa-prestamo`: se añade el requisito "Sin cargo si el titular reporta una avería grave durante el préstamo (R7)"; los requisitos R1, R2 y R3 existentes no cambian de texto (el nuevo prevalece sobre ellos solo cuando se cumple su condición).

## Impact

`apps/api/src/domain/incidencias.ts` (función pura `titularReportoGrave`), `apps/api/src/routes/prestamos.ts` (consulta de `incidencia` por vehículo y sustitución de `importeCent`/`recargoCent` por 0). Sin endpoints nuevos, sin errores nuevos y sin columnas nuevas.
