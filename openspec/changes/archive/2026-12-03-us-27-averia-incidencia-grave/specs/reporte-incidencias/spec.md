## ADDED Requirements

### Requirement: Una incidencia GRAVE pone el vehículo en AVERIADO y anula su reserva (R5)

Convenciones: las de la capacidad (origen: épica E4, historia [US-27], issue #76): reloj `now` inyectado en martes 1-dic-2026 09:10 (`2026-12-01T08:10:00.000Z`) salvo que un escenario lo cambie, estado de `seed(db)` (todos los vehículos `DISPONIBLE` salvo B-060 `AVERIADO`; B-001 a B-010 en `ST-01`), usuario por cabecera `X-Usuario-Id`, rutas bajo `/api`. Los vehículos, reservas y préstamos de partida se construyen con las propias peticiones de la API (ver design).

El sistema MUST, al responder 201 a `POST /api/vehiculos/:id/incidencias` con una incidencia `GRAVE` (`FRENOS` o `PINCHAZO`) sobre un vehículo `DISPONIBLE` o `RESERVADO`, dejar el vehículo con `estado = AVERIADO` sin modificar su `estacion_id`; y, si estaba `RESERVADO`, dejar la reserva `ACTIVA` de ese vehículo (de cualquier usuario) con `estado = CADUCADA` y no modificar ninguna otra reserva. Un vehículo ya `AVERIADO` sigue `AVERIADO`. (Origen: E4 R5, [US-27]; E2 solo define `ACTIVA`, `CONSUMIDA` y `CADUCADA`, así que la reserva anulada pasa a `CADUCADA`: decisión de equipo, ver design)

#### Scenario: [US-27] CA1 grave sobre vehículo disponible

- **GIVEN** el estado semilla (B-003 `DISPONIBLE` en `ST-01`) y el reloj a las 09:10
- **WHEN** u1 hace `POST /api/vehiculos/B-003/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }`
- **THEN** la respuesta es 201 con `vehiculoId = "B-003"`, `gravedad = "GRAVE"` y `estado = "ABIERTA"`; y la fila de B-003 en `vehiculo` tiene `estado = "AVERIADO"` y `estacion_id = "ST-01"`; y B-004 sigue `DISPONIBLE`

#### Scenario: [US-27] CA3 grave sobre vehículo reservado anula la reserva

- **GIVEN** el estado semilla, el reloj a las 09:10, que u2 ha hecho `POST /api/vehiculos/B-005/reservar` (201, reserva `ACTIVA`, B-005 `RESERVADO`) y que u3 ha hecho `POST /api/vehiculos/B-008/reservar` (201, reserva `ACTIVA`, B-008 `RESERVADO`)
- **WHEN** u1 hace `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }`
- **THEN** la respuesta es 201 con `vehiculoId = "B-005"` y `gravedad = "GRAVE"`; B-005 tiene `estado = "AVERIADO"` y `estacion_id = "ST-01"`; la reserva de u2 sobre B-005 tiene `estado = "CADUCADA"` (no `ACTIVA`); y la reserva de u3 sobre B-008 sigue `ACTIVA` con B-008 `RESERVADO`

#### Scenario: [US-27] CA1b efecto de una incidencia en la función pura

- **GIVEN** la función `efectoIncidencia(gravedad, estadoVehiculo)`
- **WHEN** se llama con `('GRAVE', 'DISPONIBLE')`, `('GRAVE', 'RESERVADO')`, `('GRAVE', 'EN_USO')`, `('GRAVE', 'AVERIADO')`, `('LEVE', 'DISPONIBLE')`, `('LEVE', 'RESERVADO')` y `('LEVE', 'EN_USO')`
- **THEN** devuelve `{ estado: 'AVERIADO', anulaReserva: false }`, `{ estado: 'AVERIADO', anulaReserva: true }`, `{ estado: 'EN_USO', anulaReserva: false }`, `{ estado: 'AVERIADO', anulaReserva: false }`, `{ estado: 'DISPONIBLE', anulaReserva: false }`, `{ estado: 'RESERVADO', anulaReserva: false }` y `{ estado: 'EN_USO', anulaReserva: false }` respectivamente

### Requirement: Una incidencia GRAVE no corta el préstamo en curso (R5)

Convenciones: las del requisito anterior.

El sistema MUST, al responder 201 a una incidencia `GRAVE` sobre un vehículo `EN_USO`, dejar el préstamo `EN_CURSO` (sin `fin`) y el vehículo `EN_USO` con `estacion_id = NULL`; el vehículo solo pasa a `AVERIADO` al devolverlo (ver `devolucion-vehiculo`). (Origen: E4 R5, [US-27])

#### Scenario: [US-27] CA5 grave sobre vehículo en uso, el préstamo sigue

- **GIVEN** el estado semilla, el reloj a las 09:10 y que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201 con el préstamo `EN_CURSO`, B-006 `EN_USO`)
- **WHEN** u1 hace `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }`
- **THEN** la respuesta es 201 con `vehiculoId = "B-006"` y `gravedad = "GRAVE"`; la fila `prestamo` de u1 sobre B-006 tiene `estado = "EN_CURSO"` y `fin` NULL; B-006 tiene `estado = "EN_USO"` y `estacion_id` NULL; y, como control, u2 hace `POST /api/vehiculos/B-003/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }` y B-003 pasa a `AVERIADO`

### Requirement: Una incidencia LEVE no cambia el vehículo ni la reserva (R6)

Convenciones: las del primer requisito de este change.

El sistema MUST, al responder 201 a una incidencia `LEVE` (`BATERIA`, `LUCES`, `CADENA`, `OTRO`), dejar sin modificar el `estado` del vehículo y el `estado` de su reserva `ACTIVA` si la tiene. (Origen: E4 R6, [US-27])

#### Scenario: [US-27] CA2 leve no cambia el estado

- **GIVEN** el estado semilla (B-004 `DISPONIBLE`) y el reloj a las 09:10
- **WHEN** u1 hace `POST /api/vehiculos/B-004/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera no enciende" }`
- **THEN** la respuesta es 201 con `gravedad = "LEVE"`; B-004 sigue `DISPONIBLE`; y, como control, u1 hace después `POST /api/vehiculos/B-003/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }` y B-003 pasa a `AVERIADO` mientras B-004 sigue `DISPONIBLE`

#### Scenario: [US-27] CA4 leve sobre vehículo reservado no anula la reserva

- **GIVEN** el estado semilla, el reloj a las 09:10 y que u2 ha hecho `POST /api/vehiculos/B-005/reservar` (201, reserva `ACTIVA`, B-005 `RESERVADO`)
- **WHEN** u1 hace `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera floja" }`
- **THEN** la respuesta es 201 con `gravedad = "LEVE"`; B-005 sigue `RESERVADO` y la reserva de u2 sigue `ACTIVA`; y, como control, u1 hace después `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` (201) y entonces B-005 pasa a `AVERIADO` y la reserva de u2 a `CADUCADA`

### Requirement: Un vehículo averiado por una incidencia no se reserva ni se desbloquea (R7, E2 R2)

Convenciones: las del primer requisito de este change.

El sistema MUST rechazar con HTTP 409 y `{ code: "VEHICULO_NO_DISPONIBLE", message }` (`message` no vacío) tanto `POST /api/vehiculos/:id/reservar` como `POST /api/vehiculos/:id/desbloquear` sobre un vehículo que ha pasado a `AVERIADO` por una incidencia `GRAVE`, sin crear ninguna reserva ni préstamo. (Origen: E4 R7 (segunda frase), E2 R2, [US-27]; HTTP 409 como en `reserva-vehiculo` y `desbloqueo-vehiculo`)

#### Scenario: [US-27] CA8 un vehículo averiado no se reserva

- **GIVEN** el estado semilla, el reloj a las 09:10 y que u1 ha hecho `POST /api/vehiculos/B-003/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }` (201, B-003 `AVERIADO`)
- **WHEN** u2 hace `POST /api/vehiculos/B-003/reservar`
- **THEN** la respuesta es 409 con `code` "VEHICULO_NO_DISPONIBLE" y `message` no vacío, y la tabla `reserva` no tiene ninguna fila

#### Scenario: [US-27] CA9 un vehículo averiado no se desbloquea

- **GIVEN** el estado semilla, el reloj a las 09:10 y que u1 ha hecho `POST /api/vehiculos/B-003/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }` (201, B-003 `AVERIADO`)
- **WHEN** u2 hace `POST /api/vehiculos/B-003/desbloquear`
- **THEN** la respuesta es 409 con `code` "VEHICULO_NO_DISPONIBLE" y `message` no vacío, y la tabla `prestamo` no tiene ninguna fila
