## Why

CR1 C5: una devolución libre (patinete en zona `LIBRE`) suma 1,00 € de recargo que no se descuenta con el bono ni cuenta para el tope diario. Hoy `POST /api/prestamos/:id/devolver` fija `recargoCent = 0` (US-19/US-20/US-21 ya están en main). Historia [US-16] (issue #58), épica CR1.

## What Changes

- Capacidad `tarifa-prestamo` (existente): se AÑADE el requisito "Recargo de la devolución libre (C5)". No se modifica R1, R2 ni R3.
- Función pura `recargoDevolucionLibre(esLibre)` en `domain/tarifas.ts` y su uso en la ruta de devolver.
- Sin endpoints, columnas ni errores nuevos (`recargo_cent` ya existe).

## Capabilities

### Modified Capabilities

- `tarifa-prestamo`: añade el recargo de 100 céntimos de la devolución libre.

## Impact

`apps/api/src/domain/tarifas.ts` y `apps/api/src/routes/prestamos.ts` (línea `const recargoCent = 0`). Interacción con [US-22] (recargo por exceso, #63, no está en main): ver `design.md`.
