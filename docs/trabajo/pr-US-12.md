Closes #57

## Spec

`openspec/changes/us-12-crear-zonas/specs/zonas/spec.md` (diseño en `openspec/changes/us-12-crear-zonas/design.md`).

## Criterios y tests

| CA | Test (`apps/api/test/cr1-us-12.test.ts`) |
|---|---|
| CA1 datos semilla de zonas | `[US-12] CA1 datos semilla de zonas` |
| CA2 el gestor crea una zona | `[US-12] CA2 el gestor crea una zona` |
| CA3 otro rol no puede crear zonas | `[US-12] CA3 otro rol no puede crear zonas` |
| CA4 tipo de zona inválido | `[US-12] CA4 tipo de zona inválido` |
| CA5 entrada inválida | `[US-12] CA5 entrada inválida` |

## Revisiones

- Tests: `docs/trabajo/revisiones/US-12-tests-v2.md` → TESTS OK (vuelta 2).
- Código: `docs/trabajo/revisiones/US-12-codigo-v1.md` → APPROVED (vuelta 1), sin hallazgos.

## Verificación

- `npm test`: API 104/104, web 19/19 en verde.
- `npx tsc -p apps/api/tsconfig.json --noEmit` sin errores.

## Cambios

- Tabla `zona` en `schema.sql`; semilla Z-01, Z-02, Z-03 en `seed.ts` (`INSERT OR IGNORE`).
- `GET /api/zonas` y `POST /api/zonas` en `apps/api/src/routes/zonas.ts`; `puedeCrearZona` en `apps/api/src/domain/zonas.ts`.
- Montaje en `app.ts`.
- Errores: 409 `ROL_NO_AUTORIZADO` (rol), 422 `VALIDATION_ERROR` (cabecera ausente, usuario desconocido, cuerpo inválido).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
