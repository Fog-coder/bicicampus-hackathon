## Why

Épica E3 (`docs/epicas/E3.md`), historia [US-20] (issue #61): el importe del préstamo debe tener en cuenta el bono (`BONO_BASICO`, `BONO_PLUS`) vigente en el instante de inicio del préstamo (R1, R2). Hoy `POST /api/prestamos/:id/devolver` aplica solo la tarifa estándar de [US-19].

## What Changes

- Nueva tabla `bono` y bonos semilla de u2 (`PLUS`, 15-nov a 14-dic-2026) y u3 (`BASICO`, 1 a 30-nov-2026), según E0.
- La devolución calcula el importe con el bono vigente en la fecha (Europe/Madrid) de `inicio` del préstamo y rellena `bonoAplicado`.
- Capacidad afectada: `tarifa-prestamo` (modificada con `modify-spec`: un requisito modificado y uno añadido).

## Impact

`apps/api/src/schema.sql`, `apps/api/src/seed.ts`, `apps/api/src/domain/tarifas.ts`, `apps/api/src/routes/prestamos.ts`. Solo API. Contratar un bono (`POST /usuarios/:id/bonos`) es de otra historia de E3.
