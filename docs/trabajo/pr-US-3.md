Closes #26

## Spec

`openspec/changes/us-3-buscar-vehiculos/specs/busqueda-vehiculos/spec.md` (design: `openspec/changes/us-3-buscar-vehiculos/design.md`)

## Trazabilidad CA → test

| CA | Test (`apps/api/test/e1-us-3.test.ts`) |
|---|---|
| CA1 filtro por tipo | `[US-3] CA1 filtro por tipo` |
| CA2 filtro por batería mínima | `[US-3] CA2 filtro por batería mínima` |
| CA3 bateriaMin solo devuelve patinetes | `[US-3] CA3 bateriaMin solo devuelve patinetes` |
| CA4 bateriaMin sin tipo | `[US-3] CA4 bateriaMin sin tipo` |
| CA5 filtro por estación | `[US-3] CA5 filtro por estación` |
| CA6 solo disponibles | `[US-3] CA6 solo disponibles` |
| CA7 filtros combinados con Y | `[US-3] CA7 filtros combinados con Y` |
| CA8 vehículos de una estación inactiva | `[US-3] CA8 vehículos de una estación inactiva` |
| CA9 orden por id | `[US-3] CA9 orden por id` |

## Revisión

- Tests (`docs/trabajo/revisiones/US-3-tests-v2.md`): TESTS OK.
- Código (`docs/trabajo/revisiones/US-3-code-v1.md`): APPROVED, sin hallazgos.
- US-1 y US-2 siguen en verde. `npx tsc -p apps/api/tsconfig.json --noEmit` sin errores.

Fuera de alcance (según spec): `reservable` y marca "batería baja" (R6, pregunta abierta 1, US-4), validación 422 de valores inválidos (sin CA), vehículos sin estación (pregunta abierta 2).
