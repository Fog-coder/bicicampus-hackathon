Closes #70
Afecta a #26

Cambio de requisitos CR1 (C8) sobre US-3 (`busqueda-vehiculos`) y US-4 (reservabilidad).

**Spec:** `openspec/changes/archive/2026-12-03-us-15-catalogo-fuera-de-estacion/specs/busqueda-vehiculos/spec.md` (archivada; `openspec/specs/busqueda-vehiculos/spec.md` actualizada).

## Trazabilidad CA → test

| CA | Test (`apps/api/test/cr1-us-15.test.ts`) |
|---|---|
| CA1 catálogo muestra el patinete fuera de estación con su zona | `[US-15] CA1 el catálogo muestra el patinete fuera de estación con su zona` |
| CA2 filtro por estado | `[US-15] CA2 filtro por estado` |
| CA3 solo disponibles excluye los fuera de estación | `[US-15] CA3 solo disponibles excluye los fuera de estación` |
| CA4 estado inválido → 422 | `[US-15] CA4 estado inválido` |
| CA5 fuera de estación no reservable aunque la batería lo permita | `[US-15] CA5 el patinete fuera de estación no es reservable aunque su batería lo permita` |

## Revisión

- Tests: `docs/trabajo/revisiones/US-15-tests-v1.md`.
- Código: `docs/trabajo/revisiones/US-15-code-v1.md`, veredicto APPROVED, sin hallazgos. Se valoró que `reservable=false` por FUERA_DE_ESTACION también aplica a bicis: inocuo, porque C2 solo permite devolución libre a patinetes.

## Verificación local

- `npm test`: API 161/161, web 19/19.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
