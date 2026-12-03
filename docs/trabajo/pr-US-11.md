Closes #48

## Spec

- `openspec/changes/us-11-acciones-vehiculo-pantalla/specs/pantalla-acciones-vehiculo/spec.md`
- `openspec/changes/us-11-acciones-vehiculo-pantalla/specs/devolucion-vehiculo/spec.md` (añade `GET /api/prestamos/en-curso`, decisión del DEV)
- Diseño: `openspec/changes/us-11-acciones-vehiculo-pantalla/design.md`

## Criterios → tests

| CA | Test | Fichero |
|---|---|---|
| CA1 ficha del vehículo con acciones | `[US-11] CA1` | `apps/web/src/test/e2-us-11.test.tsx` |
| CA2 reservar desde la pantalla | `[US-11] CA2` | `apps/web/src/test/e2-us-11.test.tsx` |
| CA3 desbloquear y ver el préstamo | `[US-11] CA3` | `apps/web/src/test/e2-us-11.test.tsx` |
| CA4 error de batería insuficiente | `[US-11] CA4` | `apps/web/src/test/e2-us-11.test.tsx` |
| CA5 préstamo en curso al abrir la pantalla | `[US-11] CA5` | `apps/web/src/test/e2-us-11.test.tsx` |
| CA5a hay un préstamo en curso | `[US-11] CA5a` | `apps/api/test/e2-us-11.test.ts` |
| CA5b no hay préstamo en curso | `[US-11] CA5b` | `apps/api/test/e2-us-11.test.ts` |
| CA5c no devuelve préstamos finalizados | `[US-11] CA5c` | `apps/api/test/e2-us-11.test.ts` |
| CA5d cabecera ausente o usuario desconocido | `[US-11] CA5d` | `apps/api/test/e2-us-11.test.ts` |
| CA6 selector de estación de devolución | `[US-11] CA6` | `apps/web/src/test/e2-us-11.test.tsx` |
| CA7 devolver desde la pantalla | `[US-11] CA7` | `apps/web/src/test/e2-us-11.test.tsx` |
| CA8 error al devolver en una estación llena | `[US-11] CA8` | `apps/web/src/test/e2-us-11.test.tsx` |

## Revisión

- Tests (`docs/trabajo/revisiones/US-11-tests-v2.md`): TESTS OK.
- Código (`docs/trabajo/revisiones/US-11-code-v1.md`): APPROVED, sin hallazgos.
- `npm test`: API 99/99 y web 19/19 en verde (incluye US-5 y US-6..US-10).
- `npx tsc` en `apps/api` y `apps/web` sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
