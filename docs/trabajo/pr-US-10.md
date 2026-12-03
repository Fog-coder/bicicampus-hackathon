Closes #47

## Historia
[US-10] Batería y exceso de tiempo en la devolución y en el mantenimiento (E2, R11 y R12).

## Spec
- `openspec/changes/us-10-bateria-exceso/specs/devolucion-vehiculo/spec.md` (se modifica)
- `openspec/changes/us-10-bateria-exceso/specs/mantenimiento-reservas/spec.md` (se modifica)
- Archivado en `openspec/specs/` en el commit `chore(openspec): archivar us-10-bateria-exceso`.

Corrección de redacción (sin cambio de comportamiento): en `devolucion-vehiculo`, CA7, el GIVEN tenía dos veces `inicio` (`05:00Z` y `04:30Z`). Se deja solo `04:30Z`, que es el que usan el WHEN/THEN y el test.

## Tabla CA → test (`apps/api/test/e2-us-10.test.ts`)

| CA | Test |
|---|---|
| CA1 | la batería del patinete baja con el uso |
| CA2 | el descuento usa la parte entera |
| CA2b | parte entera en la función pura |
| CA3 | la batería no baja de 0 |
| CA4 | la bici no cambia de batería |
| CA5 | préstamo que supera las 4 h |
| CA6 | préstamo de exactamente 4 h no se excede |
| CA6b | límite en la función pura |
| CA7 | préstamo corto no se excede |
| CA8 | el mantenimiento marca el exceso sin esperar a la devolución |
| CA9 | el mantenimiento no marca un préstamo dentro del límite |
| CA9b | límite en la función pura |

Los 12 tests llevan el id `[US-10] CAx` en el nombre.

## Veredicto del revisor
- Tests: `docs/trabajo/revisiones/US-10-tests-v1.md`, TESTS OK.
- Código: `docs/trabajo/revisiones/US-10-code-v1.md`, APPROVED (sin hallazgos; notas no bloqueantes sobre `now()` doble en `routes/mantenimiento.ts`).

## Verificación
- `npm test`: API 95/95 (10 ficheros) y web 11/11 (2 ficheros), en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.
- Sin cambios en `apps/web/` ni en `schema.sql`.
- `POST /api/mantenimiento/ejecutar` sigue respondiendo `{ reservasCaducadas }` sin campos nuevos.
