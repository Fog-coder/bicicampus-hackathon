Closes #61

## Spec
`openspec/changes/us-20-aplicar-bono/specs/tarifa-prestamo/spec.md` (delta MODIFIED R1 + ADDED R2 sobre `tarifa-prestamo`). Diseño: `openspec/changes/us-20-aplicar-bono/design.md`.

## Tabla CA → test
| CA | Test (`apps/api/test/e3-us-20.test.ts`) |
|---|---|
| CA1 Bono Plus en bici | `[US-20] CA1 Bono Plus en bici` |
| CA2 Bono Plus en patinete | `[US-20] CA2 Bono Plus en patinete` |
| CA3 Bono Básico en bici | `[US-20] CA3 Bono Básico en bici` |
| CA4 Bono Básico no cambia el patinete | `[US-20] CA4 Bono Básico no cambia el patinete` |
| CA5 bono caducado | `[US-20] CA5 bono caducado` |
| CA6 manda el bono vigente al inicio | `[US-20] CA6 manda el bono vigente al inicio, no a la devolución` |
| CA7 desde/hasta incluidos | `[US-20] CA7 el bono cubre desde \`desde\` hasta \`hasta\`, ambos incluidos` |
| CA8 redondeo .5 hacia arriba | `[US-20] CA8 redondeo del descuento al céntimo, .5 hacia arriba` |

## Revisión
- Tests (`docs/trabajo/revisiones/US-20-tests-v2.md`): TESTS OK.
- Código (`docs/trabajo/revisiones/US-20-code-v1.md`): APPROVED, sin hallazgos.

## Verificación
- `npm test`: API 119/119 y web 19/19 en verde.
- `npm run build`: correcto.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
