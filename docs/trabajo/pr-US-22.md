Closes #63

## Historia
- US-22 · Recargo por exceso de uso y total (E3 R4)
- Spec: `openspec/changes/us-22-recargo-exceso/specs/tarifa-prestamo/spec.md` (delta ADDED sobre `tarifa-prestamo`)
- Change: `us-22-recargo-exceso` (archivado en esta rama)

## Tests → criterios
| Criterio | Test |
|---|---|
| CA1 recargo sobre el importe topado | `apps/api/test/e3-us-22.test.ts` · `[US-22] CA1 recargo sobre el importe topado (R4)` |
| CA2 el recargo no cuenta para el tope | `apps/api/test/e3-us-22.test.ts` · `[US-22] CA2 el recargo no cuenta para el tope (R4)` |
| CA3 sin exceso no hay recargo | `apps/api/test/e3-us-22.test.ts` · `[US-22] CA3 sin exceso no hay recargo` |
| CA3b el límite de 4 h no recarga y 4 h 1 min sí | `apps/api/test/e3-us-22.test.ts` · `[US-22] CA3b el límite de 4 h no recarga y 4 h 1 min sí` |
| CA3c `calcularRecargo` en la función pura | `apps/api/test/e3-us-22.test.ts` · `[US-22] CA3c \`calcularRecargo\` en la función pura` |

## Revisión
- Tests (`docs/trabajo/revisiones/US-22-tests-v1.md`): TESTS OK, 5/5 fallan sin código.
- Código (`docs/trabajo/revisiones/US-22-code-v1.md`): APPROVED, sin hallazgos.
  - El recargo se calcula después del tope y no entra en `pagadoHoy`.
  - `totalCent = importeCent + recargoCent` solo en la respuesta, no se guarda.
  - `excedido` usa `superaLimite` (el mismo criterio que el resto de la API).

## Verificación local
- `npm test`: API 171/171 en verde (incluye los 5 tests de US-22); web 19/19 en verde.
- `npm run build`: en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
