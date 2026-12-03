Closes #43

## Spec
`openspec/changes/us-6-reservar-vehiculo/specs/reserva-vehiculo/spec.md` (diseño: `openspec/changes/us-6-reservar-vehiculo/design.md`)

## Criterios → tests
Tests en `apps/api/test/e2-us-6.test.ts`.

| CA | Test |
|---|---|
| CA1 reserva correcta de un patinete | `[US-6] CA1 reserva correcta de un patinete` |
| CA2 fuera del horario de servicio | `[US-6] CA2 fuera del horario de servicio` |
| CA3 antes de abrir el servicio | `[US-6] CA3 antes de abrir el servicio` |
| CA4 límite de apertura del servicio | `[US-6] CA4 límite de apertura del servicio` |
| CA5 vehículo averiado | `[US-6] CA5 vehículo averiado` |
| CA6 vehículo ya reservado por otra persona | `[US-6] CA6 vehículo ya reservado por otra persona` |
| CA7 usuario bloqueado | `[US-6] CA7 usuario bloqueado` |
| CA8 ya tiene un préstamo en curso | `[US-6] CA8 ya tiene un préstamo en curso` |
| CA9 ya tiene una reserva activa | `[US-6] CA9 ya tiene una reserva activa` |
| CA10 patinete con batería insuficiente | `[US-6] CA10 patinete con batería insuficiente` |
| CA11 patinete con batería en el límite | `[US-6] CA11 patinete con batería en el límite` |
| CA12 la bici no tiene requisito de batería | `[US-6] CA12 la bici no tiene requisito de batería` |
| CA13 R1 antes que R2 y R4 | `[US-6] CA13 R1 antes que R2 y R4` |
| CA14 R2 antes que R3, R4 y R5 | `[US-6] CA14 R2 antes que R3, R4 y R5` |
| CA15 límite de cierre del servicio | `[US-6] CA15 límite de cierre del servicio` |

Tests unitarios de `dentroDeHorario`, `calcularExpiracion`, `validarReserva` y `estaBloqueado` en el mismo fichero.

## Revisión
- Tests (`docs/trabajo/revisiones/US-6-tests-v2.md`): TESTS OK.
- Código (`docs/trabajo/revisiones/US-6-code-v1.md`): APPROVED, sin hallazgos.
- Notas no bloqueantes: 422 `VALIDATION_ERROR` ante cabecera ausente o usuario desconocido, y 404 `NOT_FOUND` ante vehículo inexistente (fuera de la spec, coherentes con decisiones del equipo).

## Verificación local
- `npm test`: apps/api 46/46, apps/web 11/11.
- `npm run build`: correcto.
