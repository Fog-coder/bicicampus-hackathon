Closes #78

## Historia

[US-29] Cola de incidencias del operario (épica E4, R8 y R10).

Spec: `openspec/changes/us-29-cola-incidencias/specs/reporte-incidencias/spec.md` y `openspec/changes/us-29-cola-incidencias/specs/pantalla-cola-incidencias/spec.md`. Diseño: `openspec/changes/us-29-cola-incidencias/design.md`.

## Criterios → tests

| CA | Test |
|---|---|
| CA1 cola con el dato semilla | `apps/api/test/e4-us-29.test.ts` |
| CA2 la cola filtra por estado | `apps/api/test/e4-us-29.test.ts` |
| CA3 orden por gravedad y luego antigüedad | `apps/api/test/e4-us-29.test.ts` |
| CA4 una leve antigua va detrás de una grave reciente | `apps/api/test/e4-us-29.test.ts` |
| CA5 un USUARIO no puede ver la cola | `apps/api/test/e4-us-29.test.ts` |
| CA6 un GESTOR no puede ver la cola | `apps/api/test/e4-us-29.test.ts` |
| CA7 estado fuera del ciclo de vida | `apps/api/test/e4-us-29.test.ts` |
| CA8 la pantalla muestra la cola del operario | `apps/web/src/test/e4-us-29.test.tsx` |

Prueba unitaria de `ordenarCola` en `apps/api/test/e4-us-29.test.ts`.

## Veredictos de revisión

- Tests: `TESTS OK` tras 2 vueltas (`docs/trabajo/revisiones/US-29-tests-v2.md`).
- Código: `APPROVED` en la vuelta 1 (`docs/trabajo/revisiones/US-29-codigo-v1.md`), sin hallazgos.

## Verificación

- `npm test`: API 212/212, web 20/20.
- `npm run build` y `tsc --noEmit` de api y web sin errores.

## Alcance

Añade `GET /api/incidencias` (API) y la sección "Cola del operario" de `<App />` (solo con el usuario de rol OPERARIO). El botón "Tomar" no hace nada: el cambio de estado es US-30. Sin cambios en `schema.sql` ni en `seed.ts`.
