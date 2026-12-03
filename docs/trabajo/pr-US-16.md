Closes #58

Spec: `openspec/changes/us-16-recargo-devolucion-libre/specs/tarifa-prestamo/spec.md` (archivada en `openspec/specs/tarifa-prestamo/`).

| Criterio | Test (`apps/api/test/cr1-us-16.test.ts`) |
|---|---|
| CA1 | `[US-16] CA1 recargo sin bono` |
| CA1b | `[US-16] CA1b la función pura del recargo` |
| CA2 | `[US-16] CA2 el recargo no se descuenta con el bono` |
| CA3 | `[US-16] CA3 el recargo no cuenta para el tope diario` |
| CA4 | `[US-16] CA4 la devolución en estación no lleva recargo` |
| CA5 | `[US-16] CA5 una devolución rechazada no cobra recargo` |

Veredicto del revisor: APPROVED (`docs/trabajo/revisiones/US-16-code-v1.md`, vuelta 1, sin hallazgos). Revisión de tests previa: `docs/trabajo/revisiones/US-16-tests-v1.md`.

Verificación: `npm test` en verde (API 191 tests, web 19 tests); `npx tsc -p apps/api/tsconfig.json --noEmit` sin errores.

Notas:
- `recargoCent` = `recargoDevolucionLibre(zonaId !== null)` tras bono y tope; no entra en `calcularImporte` ni en `totalPagadoDia`.
- Sin `totalCent` en la respuesta (opción B de la Puerta 2).
- Una devolución rechazada no escribe nada: `recargo_cent` queda NULL.
- El recargo por exceso de US-22 (#63) queda fuera de esta PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
