Closes #60

## Historia
[US-19] Calcular el importe estándar del préstamo al devolver (épica E3, R1).

## Spec
`openspec/changes/us-19-importe-prestamo/specs/tarifa-prestamo/spec.md` (diseño en `openspec/changes/us-19-importe-prestamo/design.md`).

## Tabla CA → test
| CA | Test (`apps/api/test/e3-us-19.test.ts`) |
|---|---|
| CA1 bici dentro de los 30 min gratis | `[US-19] CA1 bici dentro de los 30 minutos gratis` |
| CA2 primer bloque de bici | `[US-19] CA2 primer bloque de bici` |
| CA3 varios bloques de bici | `[US-19] CA3 varios bloques de bici` |
| CA3b límites de bloque (función pura) | `[US-19] CA3b límites de bloque en la función pura` |
| CA4 segundos redondeados hacia arriba | `[US-19] CA4 los segundos se redondean hacia arriba antes de tarificar` |
| CA5 patinete | `[US-19] CA5 patinete` |
| CA5b patinete (función pura) | `[US-19] CA5b patinete en la función pura` |

## Cambios
- `apps/api/src/domain/tarifas.ts`: `calcularImporteBase(tipo, minutos)` en céntimos, función pura.
- `apps/api/src/routes/prestamos.ts`: la devolución calcula `importeCent` y lo guarda con `recargoCent = 0` y `bonoAplicado = null`.
- `apps/api/src/schema.sql`: columnas `importe_cent`, `recargo_cent`, `bono_aplicado` en `prestamo` (sin migraciones; ver design).
- `apps/api/test/e2-us-7.test.ts`: solo añade las tres columnas nuevas con valor `null` al `toEqual` de CA1 de US-7.

## Revisión
- Tests (`docs/trabajo/revisiones/US-19-tests-v1.md`): TESTS OK.
- Código (`docs/trabajo/revisiones/US-19-codigo-v1.md`): APPROVED, sin hallazgos.

## Verificación
- `npm test`: API 111/111, web 19/19.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
