Closes #69

Afecta a #24, #43, #44

## Spec

`openspec/changes/us-14-excluir-fuera-de-estacion/specs/` (estaciones-disponibilidad, reserva-vehiculo, desbloqueo-vehiculo). Diseño: `openspec/changes/us-14-excluir-fuera-de-estacion/design.md`.

## Criterios → tests

| CA | Test | Tipo |
|---|---|---|
| CA1 | `apps/api/test/cr1-us-14.test.ts` · `[US-14] CA1 un patinete fuera de estación no ocupa dock` | Unitario (función pura) |
| CA2 | `apps/api/test/cr1-us-14.test.ts` · `[US-14] CA2 un patinete fuera de estación no cuenta como disponible` | Integración (`GET /api/estaciones`) |
| CA3 | `apps/api/test/cr1-us-14.test.ts` · `[US-14] CA3 un patinete fuera de estación no se puede reservar` | Regresión (409 `VEHICULO_NO_DISPONIBLE`) |
| CA4 | `apps/api/test/cr1-us-14.test.ts` · `[US-14] CA4 un patinete fuera de estación no se puede desbloquear` | Regresión (409 `VEHICULO_NO_DISPONIBLE`) |

CA3 y CA4 son de regresión por decisión de la persona (Puerta 2): pasan ya con el código anterior, documentado en `design.md`.

## Cambio de código

`apps/api/src/domain/estaciones.ts`: `calcularDisponibilidad` excluye `FUERA_DE_ESTACION` de los vehículos presentes en el dock. Reserva y desbloqueo no cambian.

## Revisión

Revisión de código: `docs/trabajo/revisiones/US-14-code-v1.md` → **APPROVED**, sin hallazgos. Tests: `docs/trabajo/revisiones/US-14-tests-v1.md` → TESTS OK.

## Verificación

- `npm test`: API 16 ficheros / 137 tests en verde; web 3 ficheros / 19 tests en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
