Closes #76

## Historia

[US-27] Avería grave de un vehículo (épica E4, R5, R6 y R7 segunda frase). Spec: `openspec/changes/us-27-averia-incidencia-grave/specs/reporte-incidencias/spec.md` y `openspec/changes/us-27-averia-incidencia-grave/specs/devolucion-vehiculo/spec.md` (diseño en `design.md`). El change se archiva en esta rama para actualizar `openspec/specs/reporte-incidencias` y `openspec/specs/devolucion-vehiculo`.

## Tabla CA → test

Fichero: `apps/api/test/e4-us-27.test.ts`

| Criterio | Test |
|---|---|
| CA1 | [US-27] CA1 grave sobre vehículo disponible |
| CA1b | [US-27] CA1b efecto de una incidencia en la función pura |
| CA2 | [US-27] CA2 leve no cambia el estado |
| CA3 | [US-27] CA3 grave sobre vehículo reservado anula la reserva |
| CA4 | [US-27] CA4 leve sobre vehículo reservado no anula la reserva |
| CA5 | [US-27] CA5 grave sobre vehículo en uso, el préstamo sigue |
| CA6 | [US-27] CA6 al devolver un vehículo con avería grave queda averiado |
| CA6b | [US-27] CA6b estado al devolver en la función pura |
| CA7 | [US-27] CA7 al devolver con avería leve queda disponible |
| CA8 | [US-27] CA8 un vehículo averiado no se reserva |
| CA9 | [US-27] CA9 un vehículo averiado no se desbloquea |

## Veredicto del revisor

`docs/trabajo/revisiones/US-27-code-v1.md`: APPROVED, sin hallazgos. Revisión del código contra spec y design (transacción única, reserva anulada a `CADUCADA` solo la `ACTIVA` del vehículo, `EN_USO` no se corta, devolución `AVERIADO` si hay `GRAVE` no `RESUELTA`, funciones puras con reloj inyectado, sin cambios en esquema ni seed).

## Verificación

- `npm test`: API 163/163 y web 19/19 en verde.
- `npm run build`: correcto.
- `npx tsc -p apps/api/tsconfig.json --noEmit`: sin errores.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
