Refs #79

Cierra solo la parte de API de la historia. El issue #79 **sigue abierto**: el CA7 (UI, botón "Tomar" en "Cola del operario") se aplaza a un change aparte (`us-30-boton-tomar`) hasta que US-29 (#78) esté en `main`. Por eso la PR usa `Refs #79` y no `Closes #79`.

- Spec: `openspec/changes/us-30-estado-incidencia/specs/reporte-incidencias/spec.md` (se archiva en esta rama, al fusionar se aplica a `openspec/specs/reporte-incidencias/`)
- Design: `openspec/changes/us-30-estado-incidencia/design.md`
- Revisión de tests: `docs/trabajo/revisiones/US-30-tests-v1.md` (TESTS OK)
- Revisión de código: `docs/trabajo/revisiones/US-30-code-v1.md` (APPROVED)

## Trazabilidad CA → test

Todos en `apps/api/test/e4-us-30.test.ts`.

| CA | Test |
|---|---|
| CA1 ABIERTA → EN_REPARACION | `[US-30] CA1 de ABIERTA a EN_REPARACION` |
| CA2 EN_REPARACION → RESUELTA | `[US-30] CA2 de EN_REPARACION a RESUELTA` |
| CA3 no se puede saltar de ABIERTA a RESUELTA | `[US-30] CA3 no se puede saltar de ABIERTA a RESUELTA` |
| CA4 no se puede volver a ABIERTA | `[US-30] CA4 no se puede volver de EN_REPARACION a ABIERTA` |
| CA5 una resuelta no se reabre | `[US-30] CA5 una incidencia resuelta no se reabre` |
| CA3b transiciones en la función pura | `[US-30] CA3b transiciones permitidas en la función pura` |
| CA6 un USUARIO no cambia el estado | `[US-30] CA6 un USUARIO no cambia el estado` |
| CA6b rol antes que transición (función pura) | `[US-30] CA6b el rol se evalúa antes que la transición en la función pura` |
| CA7 botón "Tomar" (UI) | Aplazado: no incluido en esta PR |

## Cambios

- `apps/api/src/domain/incidencias.ts`: `validarCambioEstado` (función pura, sin BD ni reloj).
- `apps/api/src/routes/incidencias.ts`: `PATCH /api/incidencias/:id` con cabecera `X-Usuario-Id` y cuerpo `{ estado }` validado con zod.
- Sin cambios en `apps/web`, en el esquema SQL ni en los datos semilla.

## Verificación

- `npm test`: apps/api 25 ficheros / 212 tests en verde; apps/web 3 ficheros / 19 tests en verde.
- `npm run build`: correcto.

## Notas

- El código HTTP 409 para `ROL_NO_AUTORIZADO` y `TRANSICION_INVALIDA` es decisión del equipo (la épica admite 409 o 422).
- R11 (al resolver, el vehículo vuelve a `DISPONIBLE`) es de US-31: este cambio solo toca `incidencia.estado` y `incidencia.resuelta_en`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
