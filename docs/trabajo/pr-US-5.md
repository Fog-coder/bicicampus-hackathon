Closes #38

## Historia
[US-5] Pantalla de estaciones y vehículos (épica E1). Spec: `openspec/changes/us-5-pantalla-estaciones-vehiculos/specs/pantalla-estaciones/spec.md` (archivada en `openspec/changes/archive/`).

## Trazabilidad CA → test

Tests en `apps/web/src/test/e1-us-5.test.tsx`:

| Criterio | Test |
|---|---|
| CA1 lista de estaciones con cifras | `[US-5] CA1 lista de estaciones con cifras` |
| CA2 solo estaciones activas | `[US-5] CA2 solo estaciones activas en la lista` |
| CA3 semáforo de estación | `[US-5] CA3 semáforo de estación` |
| CA4 controles de filtro | `[US-5] CA4 controles de filtro` |
| CA5 filtrar por tipo y batería | `[US-5] CA5 filtrar por tipo y batería` |
| CA6 filtrar por estación y solo disponibles | `[US-5] CA6 filtrar por estación y solo disponibles` |
| CA7 botón Ver muestra la ficha | `[US-5] CA7 botón Ver muestra la ficha` |
| CA8 marca batería baja | `[US-5] CA8 marca batería baja` |
| CA9 batería baja visible aunque no reservable | `[US-5] CA9 patinete con batería baja visible aunque no reservable` |
| CA10 error al cargar estaciones | `[US-5] CA10 error al cargar estaciones` |

## Revisión
- Tests (`docs/trabajo/revisiones/US-5-tests-v1.md`): TESTS OK.
- Código: vuelta 1 `REJECT CODE` por el color del indicador de CA3; vuelta 2 `APPROVED` (`docs/trabajo/revisiones/US-5-code-v2.md`), hallazgo resuelto sin regresiones.

## Verificación local
- `npm test`: API 27/27, web 11/11 (incluye los 10 tests de US-5).
- `npx tsc -p apps/web/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
