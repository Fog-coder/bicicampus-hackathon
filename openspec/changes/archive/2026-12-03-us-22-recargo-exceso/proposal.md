## Why

Épica E3 (`docs/epicas/E3.md`), historia [US-22] (issue #63), regla R4: si el préstamo supera las 4 h (`excedido`, E2 R12) se suma un recargo de 5,00 € (500 céntimos) que se aplica después del tope diario y no cuenta para él. Hoy `POST /api/prestamos/:id/devolver` responde `recargoCent = 0` siempre y no devuelve `totalCent`.

## What Changes

- La devolución fija `recargoCent` = 500 si `excedido` y 0 si no, lo guarda en `prestamo.recargo_cent` y responde además `totalCent` = `importeCent` + `recargoCent` (no se guarda: es derivado).
- Capacidad afectada: `tarifa-prestamo` (requisito añadido con `modify-spec`; sin cambios de esquema ni de datos semilla).
- Solo API. CA2 usa los datos acordados por el DEV: préstamo previo con `importe_cent` 300 y `recargo_cent` 500, para que distinga si el recargo cuenta para el tope.

## Impact

`apps/api/src/domain/tarifas.ts`, `apps/api/src/routes/prestamos.ts`. Sin endpoints ni columnas nuevas.
