Closes #62

## Historia
[US-21] Aplicar el tope diario de tarifas (E3 R3). Spec: `openspec/changes/us-21-tope-diario/specs/tarifa-prestamo/spec.md` (delta ADDED sobre `tarifa-prestamo`). Design: `openspec/changes/us-21-tope-diario/design.md`.

## Tests → criterios
| CA | Test (`apps/api/test/e3-us-21.test.ts`) |
|---|---|
| CA1 | `[US-21] CA1 el importe se limita a lo que falta hasta el tope` |
| CA1b | `[US-21] CA1b el tope se aplica después del bono` |
| CA1c | `[US-21] CA1c límites de aplicarTope y totalPagadoDia en la función pura` |
| CA2 | `[US-21] CA2 tope ya alcanzado` |
| CA3 | `[US-21] CA3 cuenta el día de la devolución, no el de inicio` |

## Cambios
- `apps/api/src/domain/tarifas.ts`: `TOPE_DIARIO_CENT`, `aplicarTope`, `totalPagadoDia` (día natural Europe/Madrid).
- `apps/api/src/routes/prestamos.ts`: `POST /api/prestamos/:id/devolver` aplica el tope tras el bono y guarda `importe_cent` limitado.
- Sin endpoints, columnas ni errores nuevos.

## Verificación
- `npm test`: api 138/138, web 19/19 (verde).
- `npm run build`: OK.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: OK.

## Revisión
Veredicto de code-reviewer: APPROVED (`docs/trabajo/revisiones/US-21-code-v1.md`). Tests validados en `docs/trabajo/revisiones/US-21-tests-v2.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
