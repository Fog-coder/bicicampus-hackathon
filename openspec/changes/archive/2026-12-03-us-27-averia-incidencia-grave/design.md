# Design

## Context

Modifica [US-26] (`reporte-incidencias`, issue #75) y `devolucion-vehiculo` ([US-9], issue #46) con la historia [US-27] (issue #76, épica E4, R5, R6 y R7 segunda frase). Reutiliza `incidencia` (US-26), `vehiculo`, `reserva` y `prestamo`; no hay endpoints nuevos ni cambios en `schema.sql` o `seed.ts`. Specs: `specs/reporte-incidencias/spec.md` y `specs/devolucion-vehiculo/spec.md`. Motivación: `proposal.md`. Historia solo API.

## Goals / Non-Goals

**Goals:** que una incidencia `GRAVE` ponga el vehículo en `AVERIADO` (anulando la reserva si la hay), que no corte un préstamo en curso y que el vehículo quede `AVERIADO` al devolverlo; que `LEVE` no cambie nada; reglas en funciones puras.

**Non-Goals:** no cobrar el viaje (US-28); cola, cambio de estado y resolución, incluido volver a `DISPONIBLE` (US-29 a US-31); panel (US-32); UI; devolución libre en zona de un vehículo con avería grave (ver "Fuera de alcance").

## Decisions

1. **Estado de la reserva anulada: `CADUCADA`** (pregunta abierta de la puerta 1). E2 solo define `ACTIVA`, `CONSUMIDA` y `CADUCADA` y la tabla `reserva` tiene un `CHECK` con esos tres valores. Se usa `CADUCADA` porque: (a) no cambia el contrato de E2 ni el `CHECK` (`CREATE TABLE IF NOT EXISTS` no lo actualizaría en un `bicicampus.db` ya creado y el `UPDATE` fallaría); (b) el mantenimiento (`POST /api/mantenimiento/ejecutar`) y R4 solo miran reservas `ACTIVA`, así que la anulada no vuelve a tocar el vehículo ni cuenta como reserva activa del usuario (u2 queda libre para reservar otro vehículo). Alternativa descartada: un cuarto estado `ANULADA` (más fiel al significado, pero amplía el enum de E2 y obliga a cambiar `schema.sql`, `mantenimiento.ts` y la spec de reservas). Consecuencia conocida y aceptada: tras reparar el vehículo (US-31), si nadie más lo usa, el desbloqueo de u2 respondería `RESERVA_CADUCADA` (E2 R6, spec `desbloqueo-vehiculo`), mensaje "Tu reserva ha caducado", que sigue siendo cierto. Es la decisión que el DEV debe ratificar en la puerta 2.
2. **Atomicidad** (pregunta abierta de la puerta 1): el `INSERT` de la incidencia, el `UPDATE` del vehículo y el `UPDATE` de la reserva van en una sola `db.transaction(...)` de `better-sqlite3` (patrón de `reservas.ts` y `prestamos.ts`). Todas las validaciones (cabecera, usuario, vehículo, tipo, R1 a R4) ocurren antes y fuera de la transacción: una incidencia rechazada no escribe nada, por tanto no cambia ningún vehículo ni reserva. Es una propiedad de implementación, sin escenario propio (no hay forma de forzar un fallo parcial desde la API).
3. **Efecto sobre el vehículo** (función pura `efectoIncidencia`): `GRAVE` sobre `DISPONIBLE` o `RESERVADO` → `AVERIADO` (`RESERVADO` además `anulaReserva = true`); `GRAVE` sobre `EN_USO` o `AVERIADO` → sin cambio; `LEVE` → sin cambio en cualquier estado. `estacion_id` y `bateria` no se tocan. La reserva a anular es la fila de `reserva` con `vehiculo_id` del vehículo y `estado = 'ACTIVA'` (`UPDATE reserva SET estado = 'CADUCADA' WHERE vehiculo_id = ? AND estado = 'ACTIVA'`), sea cual sea su `usuario_id` y aunque su `expira_en` ya haya pasado.
4. **Devolución en estación** (función pura `estadoAlDevolver`): el vehículo queda `AVERIADO` si tiene alguna incidencia con `gravedad = 'GRAVE'` y `estado <> 'RESUELTA'` (`ABIERTA` o `EN_REPARACION`, de cualquier usuario, no solo del titular); en otro caso `DISPONIBLE`. `estacion_id = estacionId` en ambos casos. Coherente con E4 R11: una `GRAVE` sin resolver ⇔ vehículo `AVERIADO` (salvo `EN_USO`). La consulta en `prestamos.ts` es `SELECT gravedad, estado FROM incidencia WHERE vehiculo_id = ?`. Un vehículo `AVERIADO` ocupa dock (E1 R2: `DISPONIBLE`, `RESERVADO` y `AVERIADO` cuentan), así que `ESTACION_LLENA` se evalúa igual que antes.
5. **Reservar y desbloquear un vehículo `AVERIADO`** (CA8, CA9): ya los rechaza el código actual con 409 `VEHICULO_NO_DISPONIBLE` (`validarReserva`, `validarDesbloqueo` R2) cuando `vehiculo.estado = 'AVERIADO'`. Los escenarios fallan hoy porque B-003 no llega a `AVERIADO` al reportar la incidencia; no hace falta tocar `reservas.ts` ni la parte de desbloqueo.
6. **Orden y respuesta**: la respuesta 201 de `POST /api/vehiculos/:id/incidencias` no cambia (misma forma de Incidencia que en US-26); el nuevo estado del vehículo se comprueba en la tabla `vehiculo`. La respuesta 200 de `devolver` no cambia.

## Interfaz y datos de prueba

### Endpoints (sin cambios de contrato)

- `POST /api/vehiculos/:id/incidencias` (cabecera `X-Usuario-Id`, cuerpo `{ tipo, descripcion }`): 201 con `{ id, vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn, resueltaEn }`; ahora además actualiza `vehiculo` y `reserva` como arriba.
- `POST /api/vehiculos/:id/reservar` y `POST /api/vehiculos/:id/desbloquear`: sin cambios; 201 con la Reserva `{ id, vehiculoId, usuarioId, creadaEn, expiraEn, estado }` / el Prestamo `{ id, codigo, ... }`; 409 `VEHICULO_NO_DISPONIBLE` si el vehículo está `AVERIADO`.
- `POST /api/prestamos/:id/devolver` con `{ estacionId }`: 200 con el Prestamo; el `vehiculo` queda `AVERIADO` o `DISPONIBLE` según `estadoAlDevolver`. `:id` es el `id` del préstamo devuelto por `desbloquear` (el test lo toma de la respuesta 201).

### Funciones puras

`apps/api/src/domain/incidencias.ts` (sin BD; reutiliza `EstadoVehiculo` de `domain/estaciones.ts`):

```ts
export function efectoIncidencia(
  gravedad: GravedadIncidencia,
  estadoVehiculo: EstadoVehiculo,
): { estado: EstadoVehiculo; anulaReserva: boolean };
// GRAVE: DISPONIBLE => AVERIADO; RESERVADO => AVERIADO + anulaReserva; EN_USO => EN_USO; AVERIADO => AVERIADO
// LEVE: el mismo estado, anulaReserva false. FUERA_DE_ESTACION: sin cambio (fuera de alcance, ver abajo)

export function estadoAlDevolver(
  incidencias: { gravedad: GravedadIncidencia; estado: EstadoIncidencia }[], // las del vehículo, de cualquier usuario
): 'DISPONIBLE' | 'AVERIADO'; // AVERIADO si alguna es GRAVE y no está RESUELTA
```

Pruebas unitarias (mismos valores que los escenarios CA1b y CA6b): `efectoIncidencia('GRAVE','DISPONIBLE')` = `{ estado: 'AVERIADO', anulaReserva: false }`; `('GRAVE','RESERVADO')` = `{ estado: 'AVERIADO', anulaReserva: true }`; `('GRAVE','EN_USO')` = `{ estado: 'EN_USO', anulaReserva: false }`; `('GRAVE','AVERIADO')` = `{ estado: 'AVERIADO', anulaReserva: false }`; `('LEVE','DISPONIBLE')`, `('LEVE','RESERVADO')` y `('LEVE','EN_USO')` devuelven el mismo estado con `anulaReserva: false`. `estadoAlDevolver([])` = `'DISPONIBLE'`; con `GRAVE/ABIERTA` y con `GRAVE/EN_REPARACION` = `'AVERIADO'`; con `GRAVE/RESUELTA` y con `LEVE/ABIERTA` = `'DISPONIBLE'`; con `LEVE/ABIERTA` + `GRAVE/ABIERTA` = `'AVERIADO'`.

### Datos de partida

Todos los escenarios: `openDb(':memory:')`, `seed(db)` y `createApp(db, () => ahora)` con un reloj mutable `let ahora = new Date('2026-12-01T09:10:00+01:00')` (`08:10Z`); para CA6 y CA7 el test hace `ahora = new Date('2026-12-01T09:22:00+01:00')` (`08:22Z`) antes de devolver (12 minutos desde el desbloqueo). No se insertan filas a mano: la reserva, el préstamo y las incidencias se crean con las propias peticiones de la API, que ya están implementadas (US-6, US-7, US-26). Todas las peticiones llevan `X-Usuario-Id`. Semilla usada: B-003 a B-008 `DISPONIBLE` en `ST-01` (bicis); `ST-05` activa con docks libres (capacidad 12, 8 vehículos); B-060 `AVERIADO`; u1 a u3 `USUARIO`. Tras `seed(db)`, `reserva` y `prestamo` están vacías. El test lee el estado con `SELECT estado, estacion_id FROM vehiculo WHERE id = ?`, `SELECT estado FROM reserva WHERE id = ?` (el `id` sale de la respuesta 201 de `reservar`), `SELECT estado, fin FROM prestamo WHERE id = ?` y `SELECT COUNT(*) AS n FROM reserva` / `prestamo`.

| Escenario | Preparación (vía API) | Petición bajo prueba | Resultado |
|---|---|---|---|
| CA1 | ninguna | u1 `POST /api/vehiculos/B-003/incidencias` `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }` | 201 `GRAVE`; B-003 `AVERIADO`, `estacion_id` `ST-01`; B-004 `DISPONIBLE` |
| CA1b | n/a | `efectoIncidencia(...)` (7 combinaciones de la spec) | valores de la spec |
| CA2 | ninguna | u1 `POST /api/vehiculos/B-004/incidencias` `{ "tipo": "LUCES", "descripcion": "Luz trasera no enciende" }`; después u1 B-003 `PINCHAZO` "Rueda delantera pinchada" | 201 `LEVE`, B-004 `DISPONIBLE`; control: B-003 `AVERIADO`, B-004 `DISPONIBLE` |
| CA3 | u2 `POST /api/vehiculos/B-005/reservar` (201); u3 `POST /api/vehiculos/B-008/reservar` (201) | u1 `POST /api/vehiculos/B-005/incidencias` `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` | 201 `GRAVE`; B-005 `AVERIADO` en `ST-01`; reserva de u2 `CADUCADA`; reserva de u3 `ACTIVA`, B-008 `RESERVADO` |
| CA4 | u2 `POST /api/vehiculos/B-005/reservar` (201) | u1 B-005 `{ "tipo": "LUCES", "descripcion": "Luz trasera floja" }`; después u1 B-005 `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` | 201 `LEVE`, B-005 `RESERVADO`, reserva `ACTIVA`; control: 201 y B-005 `AVERIADO`, reserva `CADUCADA` |
| CA5 | u1 `POST /api/vehiculos/B-006/desbloquear` (201, guardar `id`) | u1 B-006 `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }`; control: u2 B-003 `PINCHAZO` "Rueda delantera pinchada" | 201 `GRAVE`; préstamo `EN_CURSO`, `fin` NULL; B-006 `EN_USO`, `estacion_id` NULL; control: B-003 `AVERIADO` |
| CA6 | u1 desbloquea B-006 (09:10, guardar `id`); u1 reporta `FRENOS` en B-006 (201); `ahora` = 09:22 | u1 `POST /api/prestamos/<id>/devolver` `{ "estacionId": "ST-05" }` | 200 `FINALIZADO`, `minutos` 12, `estacionDestinoId` `ST-05`; B-006 `AVERIADO`, `estacion_id` `ST-05` |
| CA6b | n/a | `estadoAlDevolver(...)` (6 listas de la spec) | `'DISPONIBLE'`, `'AVERIADO'`, `'AVERIADO'`, `'DISPONIBLE'`, `'DISPONIBLE'`, `'AVERIADO'` |
| CA7 | u1 desbloquea B-006 (09:10, guardar `id`); u1 reporta `LUCES` "Luz trasera floja" en B-006 (201); `ahora` = 09:22 | u1 `POST /api/prestamos/<id>/devolver` `{ "estacionId": "ST-05" }`; control en BD nueva con `FRENOS` "Frenos sin respuesta" en lugar de `LUCES` | 200 `FINALIZADO`, B-006 `DISPONIBLE` en `ST-05`; control: B-006 `AVERIADO` |
| CA8 | u1 reporta `PINCHAZO` "Rueda delantera pinchada" en B-003 (201) | u2 `POST /api/vehiculos/B-003/reservar` | 409 `VEHICULO_NO_DISPONIBLE`, `message` no vacío; `reserva` 0 filas |
| CA9 | u1 reporta `PINCHAZO` "Rueda delantera pinchada" en B-003 (201) | u2 `POST /api/vehiculos/B-003/desbloquear` | 409 `VEHICULO_NO_DISPONIBLE`, `message` no vacío; `prestamo` 0 filas |

## Tests existentes afectados

Revisados con el código actual, ninguno se rompe y ninguno hay que cambiar:

- `apps/api/test/e4-us-26.test.ts`: solo `[US-26] CA2` (PINCHAZO sobre B-003, ahora lo deja `AVERIADO`) y `[US-26] CA10` (FRENOS sobre B-060, ya `AVERIADO`) reportan `GRAVE` por la API, y ninguno lee `vehiculo.estado`. Las filas `GRAVE` de `PREVIAS` (B-014, B-015) se insertan a mano y no pasan por el router. Los demás reportes son `LEVE`.
- Tests de devolución (`e2-us-9`, `e2-us-10`, `cr1-us-13`, `e3-us-19`, `e3-us-20`): no crean incidencias y la única incidencia semilla (`INC-01`) es de B-060, que ninguno devuelve, así que `estadoAlDevolver` da `DISPONIBLE` como hasta ahora. `e2-us-6` y `e2-us-7` usan B-060 `AVERIADO` de la semilla (no cambia).
- Lo que sí lee o cambia esta historia: el requisito "Finalizar el préstamo al devolver (R10)" de `devolucion-vehiculo` (su texto decía "pasar el vehículo a `DISPONIBLE`" sin excepciones; se amplía y se conservan sus cinco escenarios tal cual). `test-creator` debe crear `apps/api/test/e4-us-27.test.ts` y no tocar los `[US-9]`.
- El requisito "La devolución en estación no cambia ni cuenta como libre (C2)" no se modifica: su escenario no tiene incidencias y sigue dando `DISPONIBLE`.

## Fuera de alcance de esta historia

- Devolución libre en zona (`{ zonaId }`, CR1) de un vehículo con una `GRAVE` sin resolver: ningún CA de US-27 la cubre y el vehículo seguiría `FUERA_DE_ESTACION` como ahora. R11 (US-31) habla de volver a `DISPONIBLE` "en su estación", que no existe en ese caso; lo debe decidir el DEV antes de US-31.
- `GRAVE` sobre un vehículo `FUERA_DE_ESTACION`: `efectoIncidencia` lo deja sin cambio por la misma razón (sin CA).
- Que el viaje no se cobre cuando el titular reporta una `GRAVE` (R7 primera frase, US-28): CA6 no comprueba `importeCent` ni `recargoCent`.
- Reabrir el vehículo al resolver la incidencia (US-31).

## Risks / Trade-offs

- [Reserva anulada como `CADUCADA`] → ver Decisión 1; reversible en la puerta 2 cambiando a un estado `ANULADA` (afectaría a `schema.sql`, `mantenimiento.ts` y los escenarios CA3/CA4).
- [Una `GRAVE` de otro usuario también deja `AVERIADO` al devolver] → R5 no distingue quién reporta; solo el cobro (US-28) distingue al titular.
- [Un `bicicampus.db` preexistente no se migra] → no hay cambios de esquema en esta historia.
