# Trazabilidad

Ejemplo completo con una cifra real de la app: las bicis, patinetes y docks libres de la estación Ágora (ST-01).

| Eslabón | Dónde | Qué dice |
|---|---|---|
| Épica | [`docs/epicas/E1.md`](../epicas/E1.md), reglas R2 y R3 | `docksLibres` = capacidad − vehículos presentes; solo cuentan como disponibles los `DISPONIBLE`. Semilla: Ágora, capacidad 16, 10 bicis y 4 patinetes. |
| Historia | Issue #24 `[US-1] Listar estaciones con su disponibilidad`, en [`docs/trabajo/historias-E1.md`](../trabajo/historias-E1.md) (aprobada en la puerta 1) | CA2: «"ST-01" tiene 10 bicisDisponibles, 4 patinetesDisponibles, 2 docksLibres y semáforo "NORMAL"». |
| Spec | [`openspec/specs/estaciones-disponibilidad/spec.md`](../../openspec/specs/estaciones-disponibilidad/spec.md), `Requirement: Disponibilidad por tipo` | `Scenario: [US-1] CA2 cifras de una estación`, con los mismos valores exactos. Change archivado: `openspec/changes/archive/2026-12-02-us-1-listar-estaciones/` (aprobado en la puerta 2). |
| Test | [`apps/api/test/e1-us-1.test.ts`](../../apps/api/test/e1-us-1.test.ts) | `it('[US-1] CA2 cifras de una estación')`: Supertest contra `GET /api/estaciones` sobre la base en memoria con la semilla. |
| Revisión | [`docs/trabajo/revisiones/US-1-tests-v1.md`](../trabajo/revisiones/US-1-tests-v1.md) y [`US-1-code-v1.md`](../trabajo/revisiones/US-1-code-v1.md) | code-reviewer empareja `CA2` con su test antes del código y aprueba el código después. |
| Código | `apps/api/src/domain/estaciones.ts` (regla pura) y `apps/api/src/routes/estaciones.ts` (endpoint) | |
| Commit y PR | `0623266 feat(us-1): listar estaciones con disponibilidad`, `4cf757f chore(openspec): archivar us-1-listar-estaciones`, PR #29 (`Closes #24`) | |
| Pantalla | Issue #38 `[US-5]`, spec [`openspec/specs/pantalla-estaciones/spec.md`](../../openspec/specs/pantalla-estaciones/spec.md), test [`apps/web/src/test/e1-us-5.test.tsx`](../../apps/web/src/test/e1-us-5.test.tsx), PR #39 | La misma cifra llega a la interfaz: `[US-5] CA1 lista de estaciones con cifras` comprueba que la fila "Ágora" muestra `Bicis 10`, `Patinetes 4` y `Docks libres 2`, con el `fetch` simulado con la respuesta de la spec de US-1. |

El id une los eslabones: la historia lo escribe como `CA2` bajo `## [US-1]` (y así va al issue #24), y la spec y el test lo llevan literal como `[US-1] CA2`. `git grep "US-1\] CA2"` encuentra el escenario de la spec (vigente y archivado) y el test.

Las demás historias de E1 siguen el mismo patrón: issues #25–#27, specs `ficha-estacion` y `busqueda-vehiculos`, tests `e1-us-2…4.test.ts` y PRs #31, #33 y #34.
