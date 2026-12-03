Closes #59

## Spec
`openspec/changes/us-17-recoger-vehiculo/specs/recogida-vehiculo/spec.md` (archivada en `openspec/specs/recogida-vehiculo/`). Diseño: `openspec/changes/us-17-recoger-vehiculo/design.md`.

## Trazabilidad CA → test
Todos en `apps/api/test/cr1-us-17.test.ts`.

| CA | Test |
|---|---|
| CA1 | `[US-17] CA1 recogida correcta` |
| CA2 | `[US-17] CA2 un usuario normal no recoge` |
| CA3 | `[US-17] CA3 estación llena` |
| CA3b | `[US-17] CA3b límite del dock libre en la función pura` |
| CA4 | `[US-17] CA4 estación no operativa` |
| CA5 | `[US-17] CA5 sin estacionId` |
| CA6 | `[US-17] CA6 vehículo que no está fuera de estación` |
| CA7 | `[US-17] CA7 orden en la función pura y cuerpo antes que rol` |

## Revisión
- Código v1: REJECT CODE (404 de vehículo antes del rol). Corregido en la ruta: rol antes del 404, según `design.md`.
- Código v2: APPROVED, sin hallazgos. `docs/trabajo/revisiones/US-17-code-v2.md`.
- Tests v1: `docs/trabajo/revisiones/US-17-tests-v1.md`.

## Verificación
- `npm test`: API 174/174 y web 19/19 en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
