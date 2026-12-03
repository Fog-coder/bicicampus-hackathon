## Why

Épica E3 (`docs/epicas/E3.md`), historia [US-21] (issue #62), regla R3: un usuario no paga más de 6,00 € (600 céntimos) por día natural en tarifas. Hoy `POST /api/prestamos/:id/devolver` calcula el importe con tarifa y bono ([US-19], [US-20]) sin ningún tope.

## What Changes

- La devolución limita `importeCent` a lo que falte hasta 600 céntimos según lo ya pagado ese día por el titular (tarifas de préstamos FINALIZADOS con `fin` en el día natural de la devolución, `Europe/Madrid`; el recargo no cuenta). El tope se aplica después del bono.
- Capacidad afectada: `tarifa-prestamo` (requisito añadido con `modify-spec`; sin cambios de esquema ni de datos semilla).
- Solo API (CA1..CA3, más CA1b y CA1c). El CA de UI "Mi cuenta" (CA4 de la historia original) pasa a [US-25] como CA8.

## Impact

`apps/api/src/domain/tarifas.ts`, `apps/api/src/routes/prestamos.ts`. Solo API; sin endpoints nuevos ni columnas nuevas.
