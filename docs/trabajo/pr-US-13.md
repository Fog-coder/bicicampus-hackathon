Closes #68

Afecta a #46 (modifica US-9 · devolución de vehículos).

## Spec

`openspec/changes/us-13-devolver-patinete-zona-libre/specs/devolucion-vehiculo/spec.md` (archivada en `openspec/specs/devolucion-vehiculo/`).

## Tabla CA → test

Fichero: `apps/api/test/cr1-us-13.test.ts`

| CA | Test |
|---|---|
| CA1 | [US-13] CA1 devolución libre correcta |
| CA2 | [US-13] CA2 una bici no puede devolverse en zona |
| CA3 | [US-13] CA3 zona prohibida |
| CA4 | [US-13] CA4 tercera devolución libre en 7 días permitida |
| CA5 | [US-13] CA5 cuarta devolución libre en 7 días bloqueada |
| CA6 | [US-13] CA6 las devoluciones libres de hace más de 7 días no cuentan |
| CA6b | [US-13] CA6b ventana móvil y umbral en las funciones puras |
| CA7 | [US-13] CA7 solo el titular devuelve, también en zona |
| CA8 | [US-13] CA8 DEVOLUCION_LIBRE_NO_PERMITIDA antes que ZONA_PROHIBIDA y DEVOLUCION_LIBRE_BLOQUEADA |
| CA9 | [US-13] CA9 ZONA_PROHIBIDA antes que DEVOLUCION_LIBRE_BLOQUEADA |
| CA9b | [US-13] CA9b orden en la función pura |
| CA10 | [US-13] CA10 la devolución en estación no cuenta como libre |
| CA11 | [US-13] CA11 sin estacionId ni zonaId (sustituye a [US-9] CA10) |
| CA12 | [US-13] CA12 zona inexistente |
| CA13 | [US-13] CA13 estacionId y zonaId a la vez |

`apps/api/test/e2-us-9.test.ts`: se retira `[US-9] CA10` (sustituido por CA11).
`apps/api/test/e2-us-7.test.ts`: `toEqual` → `toMatchObject` por la columna nueva `prestamo.zona_destino_id`.

## Resumen del revisor

`docs/trabajo/revisiones/US-13-code-v1.md`: VEREDICTO APPROVED, vuelta 1, sin hallazgos.

`npm test` en verde (API 118 tests, web 19 tests); `npx tsc -p apps/api/tsconfig.json --noEmit` sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
