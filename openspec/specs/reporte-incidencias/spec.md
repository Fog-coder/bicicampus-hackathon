# reporte-incidencias Specification

## Purpose

TBD - created by archiving change us-26-reportar-incidencia. Update Purpose after archive.

## Requirements

### Requirement: Registrar una incidencia

Convenciones de la capacidad (origen: épica E4, historia [US-26], issue #75): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el reloj está en martes 1-dic-2026 09:10 (`2026-12-01T08:10:00.000Z`) y el estado es el de `seed(db)`; el usuario actúa con la cabecera `X-Usuario-Id`; las rutas cuelgan de `/api`; todo error de negocio responde `{ "code", "message" }` con `message` texto no vacío. La tabla `incidencia` tras `seed(db)` contiene exactamente una fila: la incidencia semilla de E4 (B-060, u2, `FRENOS`, `GRAVE`, `ABIERTA`, "Freno trasero sin respuesta", 29-nov-2026).

El sistema MUST, ante `POST /api/vehiculos/:id/incidencias` con cuerpo `{ tipo, descripcion }` que cumple R1 a R4, responder 201 con la Incidencia `{ id, vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn, resueltaEn }`, guardarla en la tabla `incidencia` con `estado = ABIERTA`, `creadaEn = now` y `resueltaEn = null`, y derivar la `gravedad` del `tipo`: `FRENOS` y `PINCHAZO` son `GRAVE`; `BATERIA`, `LUCES`, `CADENA` y `OTRO` son `LEVE`. (Origen: E4 "Reportar" y diccionario `Incidencia`, [US-26])

#### Scenario: [US-26] CA1 incidencia leve registrada (tipo y gravedad)

- **GIVEN** el estado semilla y el reloj a las 09:10
- **WHEN** u1 hace `POST /api/vehiculos/B-004/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera no enciende" }`
- **THEN** la respuesta es 201 con `id` (texto no vacío), `vehiculoId = "B-004"`, `usuarioId = "u1"`, `tipo = "LUCES"`, `descripcion = "Luz trasera no enciende"`, `gravedad = "LEVE"`, `estado = "ABIERTA"`, `creadaEn` = instante 09:10 del 1-dic-2026 (Madrid) y `resueltaEn = null`; la tabla `incidencia` contiene 2 filas y la nueva (mismo `id`) tiene `estado = "ABIERTA"` y `resuelta_en` NULL

#### Scenario: [US-26] CA2 incidencia grave registrada (tipo y gravedad)

- **GIVEN** el estado semilla y el reloj a las 09:10
- **WHEN** u1 hace `POST /api/vehiculos/B-003/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }`
- **THEN** la respuesta es 201 con `vehiculoId = "B-003"`, `usuarioId = "u1"`, `tipo = "PINCHAZO"`, `gravedad = "GRAVE"` y `estado = "ABIERTA"`

### Requirement: Descripción de 5 a 200 caracteres (R1)

El sistema MUST rechazar con HTTP 422 y `{ code: "DESCRIPCION_INVALIDA", message }` un reporte cuya `descripcion` esté ausente o tenga menos de 5 o más de 200 caracteres (longitud del texto recibido, sin recortar espacios), sin crear ninguna incidencia, y aceptar las de exactamente 5 y exactamente 200 caracteres. (Origen: E4 R1, [US-26]; el código HTTP es decisión de equipo, la épica admite 409 o 422)

#### Scenario: [US-26] CA3 descripción demasiado corta

- **GIVEN** el estado semilla
- **WHEN** u1 hace `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "OTRO", "descripcion": "mal" }`
- **THEN** la respuesta es 422 con `code` "DESCRIPCION_INVALIDA" y `message` no vacío, y la tabla `incidencia` sigue con 1 fila (la semilla)

#### Scenario: [US-26] CA4 límites de longitud de la descripción

- **GIVEN** el estado semilla
- **WHEN** u1 hace `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "OTRO", "descripcion": "abcde" }` (5 caracteres), después `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "OTRO", "descripcion": <"a" repetida 200 veces> }`, después `POST /api/vehiculos/B-007/incidencias` con `{ "tipo": "OTRO", "descripcion": "abcd" }` (4 caracteres) y por último `POST /api/vehiculos/B-007/incidencias` con `{ "tipo": "OTRO", "descripcion": <"a" repetida 201 veces> }`
- **THEN** las dos primeras respuestas son 201 (la primera con `gravedad = "LEVE"`) y las dos últimas son 422 con `code` "DESCRIPCION_INVALIDA"; la tabla `incidencia` tiene 3 filas (la semilla y las dos creadas)

#### Scenario: [US-26] CA5 descripción ausente

- **GIVEN** el estado semilla
- **WHEN** u1 hace `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "OTRO" }` (sin `descripcion`)
- **THEN** la respuesta es 422 con `code` "DESCRIPCION_INVALIDA" y `message` no vacío, y la tabla `incidencia` sigue con 1 fila

### Requirement: Batería solo en patinetes (R2)

El sistema MUST rechazar con HTTP 422 y `{ code: "TIPO_NO_APLICABLE", message }` el reporte de tipo `BATERIA` sobre un vehículo de tipo `BICI`, sin crear ninguna incidencia, y aceptarlo sobre un `PATINETE`. (Origen: E4 R2, [US-26]; el código HTTP es decisión de equipo)

#### Scenario: [US-26] CA6 batería en una bici

- **GIVEN** el estado semilla (B-005 es una `BICI`)
- **WHEN** u1 hace `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "BATERIA", "descripcion": "Sin batería" }`
- **THEN** la respuesta es 422 con `code` "TIPO_NO_APLICABLE" y `message` no vacío, y la tabla `incidencia` sigue con 1 fila

#### Scenario: [US-26] CA7 batería en un patinete

- **GIVEN** el estado semilla (P-001 es un `PATINETE`)
- **WHEN** u1 hace `POST /api/vehiculos/P-001/incidencias` con `{ "tipo": "BATERIA", "descripcion": "No carga la batería" }`
- **THEN** la respuesta es 201 con `vehiculoId = "P-001"`, `tipo = "BATERIA"` y `gravedad = "LEVE"`

### Requirement: Sin duplicadas sin resolver del mismo usuario (R3)

El sistema MUST rechazar con HTTP 409 y `{ code: "INCIDENCIA_DUPLICADA", message }` el reporte de un usuario con el mismo `tipo` sobre el mismo vehículo cuando ya existe una incidencia suya de ese tipo y vehículo en estado distinto de `RESUELTA`, sin crear ninguna incidencia. Las incidencias de otros usuarios y las `RESUELTA` no cuentan. La descripción no se compara. (Origen: E4 R3, [US-26]; el código HTTP es decisión de equipo)

#### Scenario: [US-26] CA8 incidencia duplicada del mismo usuario

- **GIVEN** el estado semilla y que u1 ha reportado `LUCES` sobre B-004 con `POST /api/vehiculos/B-004/incidencias` y `{ "tipo": "LUCES", "descripcion": "Luz trasera no enciende" }` (201, queda `ABIERTA`)
- **WHEN** u1 hace `POST /api/vehiculos/B-004/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera sigue apagada" }`
- **THEN** la respuesta es 409 con `code` "INCIDENCIA_DUPLICADA" y `message` no vacío, y la tabla `incidencia` sigue con 2 filas (la semilla y la primera de u1)

#### Scenario: [US-26] CA9 la duplicada deja de contar cuando la suya está resuelta

- **GIVEN** el estado semilla más la fila extra `RESUELTA` de u1 (`LUCES` sobre B-004, ver design)
- **WHEN** u1 hace `POST /api/vehiculos/B-004/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera no enciende" }`
- **THEN** la respuesta es 201 con `vehiculoId = "B-004"`, `tipo = "LUCES"` y `estado = "ABIERTA"`

#### Scenario: [US-26] CA10 la regla de duplicada es por usuario

- **GIVEN** el estado semilla (u2 tiene `FRENOS` `ABIERTA` sobre B-060)
- **WHEN** u1 hace `POST /api/vehiculos/B-060/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }`
- **THEN** la respuesta es 201 con `vehiculoId = "B-060"`, `usuarioId = "u1"`, `tipo = "FRENOS"` y `gravedad = "GRAVE"`; y, como control, un `POST /api/vehiculos/B-060/incidencias` posterior de u2 con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` responde 409 con `code` "INCIDENCIA_DUPLICADA"

### Requirement: Máximo 5 incidencias por usuario y día (R4)

El sistema MUST rechazar con HTTP 409 y `{ code: "LIMITE_INCIDENCIAS", message }` el reporte de un usuario que ya tiene 5 incidencias con `creadaEn` en el mismo día natural de `Europe/Madrid` que `now` (cualquiera que sea su estado), sin crear ninguna incidencia; con 4 o menos el reporte se acepta. El día natural va de las 00:00 a las 24:00 de Madrid (no del día UTC) y el recuento es por usuario. (Origen: E4 R4, [US-26]; el código HTTP es decisión de equipo)

#### Scenario: [US-26] CA11 sexta incidencia del día

- **GIVEN** el estado semilla, el reloj a las 09:10 y las 5 filas extra de u1 de hoy sobre B-011 a B-015 con tipos distintos (ver design)
- **WHEN** u1 hace `POST /api/vehiculos/B-010/incidencias` con `{ "tipo": "OTRO", "descripcion": "Sexta incidencia" }`
- **THEN** la respuesta es 409 con `code` "LIMITE_INCIDENCIAS" y `message` no vacío, y la tabla `incidencia` sigue con 6 filas (la semilla y las 5 de u1)

#### Scenario: [US-26] CA12 quinta incidencia del día permitida

- **GIVEN** el estado semilla, el reloj a las 09:10 y las 4 primeras filas extra de u1 de hoy sobre B-011 a B-014 (ver design)
- **WHEN** u1 hace `POST /api/vehiculos/B-010/incidencias` con `{ "tipo": "CADENA", "descripcion": "Quinta incidencia" }`
- **THEN** la respuesta es 201 con `vehiculoId = "B-010"`, `tipo = "CADENA"` y `gravedad = "LEVE"`

#### Scenario: [US-26] CA13 el límite se cuenta por día natural en Madrid

- **GIVEN** el estado semilla, el reloj a las 09:10 del 1-dic y las 5 filas extra de u1 con `creada_en` `2026-11-30T22:50:00.000Z` (23:50 del 30-nov en Madrid; ver design)
- **WHEN** u1 hace `POST /api/vehiculos/B-010/incidencias` con `{ "tipo": "OTRO", "descripcion": "Incidencia del día" }`
- **THEN** la respuesta es 201; y, como control, con las 5 filas extra de u1 con `creada_en` `2026-11-30T23:30:00.000Z` (00:30 del 1-dic en Madrid, ya de hoy aunque sea el día 30 en UTC) la misma petición responde 409 con `code` "LIMITE_INCIDENCIAS"

#### Scenario: [US-26] CA14 el límite es por usuario

- **GIVEN** el estado semilla, el reloj a las 09:10 y las 5 filas extra de u1 de hoy sobre B-011 a B-015 (ver design)
- **WHEN** u2 hace `POST /api/vehiculos/B-010/incidencias` con `{ "tipo": "OTRO", "descripcion": "Incidencia de u2" }`
- **THEN** la respuesta es 201 con `usuarioId = "u2"`

### Requirement: Tipo dentro del catálogo

El sistema MUST rechazar con HTTP 422 y `{ code: "VALIDATION_ERROR", message }` un reporte cuyo `tipo` no sea uno de `FRENOS`, `PINCHAZO`, `BATERIA`, `LUCES`, `CADENA`, `OTRO`, sin crear ninguna incidencia. (Origen: E4 "Reportar", [US-26]; la épica no define código para la entrada inválida: decisión de equipo `VALIDATION_ERROR`)

#### Scenario: [US-26] CA15 tipo fuera del catálogo

- **GIVEN** el estado semilla
- **WHEN** u1 hace `POST /api/vehiculos/B-005/incidencias` con `{ "tipo": "RUIDO", "descripcion": "Hace un ruido raro" }`
- **THEN** la respuesta es 422 con `code` "VALIDATION_ERROR" y `message` no vacío, y la tabla `incidencia` sigue con 1 fila; como control, la misma petición con `"tipo": "OTRO"` responde 201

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

### Requirement: Cola de incidencias del operario filtrada por estado (R8)

Convenciones: las de la capacidad (origen: épica E4, historia [US-29], issue #78): reloj `now` inyectado (esta consulta no lo usa), horas en `Europe/Madrid`, estado de `seed(db)` salvo que un escenario añada filas, usuario por cabecera `X-Usuario-Id`, rutas bajo `/api`, todo error de negocio responde `{ "code", "message" }` con `message` texto no vacío.

El sistema MUST, ante `GET /api/incidencias?estado=<ESTADO>` de un usuario con rol `OPERARIO` y `<ESTADO>` uno de `ABIERTA`, `EN_REPARACION` o `RESUELTA`, responder 200 con un array JSON con las incidencias de la tabla `incidencia` cuyo `estado` es `<ESTADO>`, cada una con la forma Incidencia `{ id, vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn, resueltaEn }` (`creadaEn` y `resueltaEn` en ISO 8601 UTC, `resueltaEn = null` si no está resuelta). (Origen: E4 R8 y diccionario `Incidencia`, [US-29])

#### Scenario: [US-29] CA1 cola con el dato semilla

- **GIVEN** el estado semilla (la tabla `incidencia` tiene solo la fila `INC-01`)
- **WHEN** u4 hace `GET /api/incidencias?estado=ABIERTA`
- **THEN** la respuesta es 200 con un array de exactamente 1 elemento: `id = "INC-01"`, `vehiculoId = "B-060"`, `tipo = "FRENOS"`, `gravedad = "GRAVE"`, `estado = "ABIERTA"`, `usuarioId = "u2"`, `descripcion = "Freno trasero sin respuesta"`, `creadaEn = "2026-11-29T09:00:00.000Z"` y `resueltaEn = null`

#### Scenario: [US-29] CA2 la cola filtra por estado

- **GIVEN** el estado semilla más la fila extra `INC-T4` `EN_REPARACION` sobre B-004 (ver design), de modo que hay una `ABIERTA` (`INC-01`) y una `EN_REPARACION` (`INC-T4`)
- **WHEN** u4 hace `GET /api/incidencias?estado=EN_REPARACION` y, como control, `GET /api/incidencias?estado=ABIERTA`
- **THEN** la primera respuesta es 200 con un array de exactamente 1 elemento con `id = "INC-T4"`, `vehiculoId = "B-004"` y `estado = "EN_REPARACION"`; y la de control es 200 con exactamente 1 elemento con `id = "INC-01"`

### Requirement: Orden de la cola por gravedad y antigüedad (R10)

El sistema MUST ordenar el array de `GET /api/incidencias?estado=<ESTADO>` con las `GRAVE` antes que las `LEVE` y, dentro de cada gravedad, por `creadaEn` ascendente (la más antigua primero), de modo que una `LEVE` antigua va detrás de una `GRAVE` reciente. (Origen: E4 R10, [US-29])

#### Scenario: [US-29] CA3 orden por gravedad y luego antigüedad

- **GIVEN** el estado semilla (B-060 `GRAVE` `ABIERTA` del 29-nov 09:00Z) más las filas extra `INC-T1` (B-004 `LEVE` `ABIERTA` del 30-nov) e `INC-T2` (B-003 `GRAVE` `ABIERTA` del 1-dic 09:10 Madrid), ver design
- **WHEN** u4 hace `GET /api/incidencias?estado=ABIERTA`
- **THEN** la respuesta es 200 con 3 elementos cuyos `vehiculoId` en orden son `["B-060", "B-003", "B-004"]`

#### Scenario: [US-29] CA4 una leve antigua va detrás de una grave reciente

- **GIVEN** el estado semilla más las filas extra `INC-T2` (B-003 `GRAVE` `ABIERTA` del 1-dic 09:10 Madrid) e `INC-T3` (B-005 `LEVE` `ABIERTA` del 29-nov 09:00 Madrid, anterior a `INC-01`), ver design
- **WHEN** u4 hace `GET /api/incidencias?estado=ABIERTA`
- **THEN** la respuesta es 200 con 3 elementos cuyos `vehiculoId` en orden son `["B-060", "B-003", "B-005"]` (la `LEVE` B-005, la más antigua de las tres, es la última)

### Requirement: Solo el operario ve la cola (R8)

El sistema MUST rechazar con HTTP 409 y `{ code: "ROL_NO_AUTORIZADO", message }` cualquier `GET /api/incidencias` de un usuario con rol `USUARIO` o `GESTOR`, sin devolver incidencias. (Origen: E4 R8, [US-29]; el código HTTP es decisión de equipo, la épica admite 409 o 422, y 409 es el que ya usan `recogida-vehiculo` y `zonas` para este mismo código)

#### Scenario: [US-29] CA5 un USUARIO no puede ver la cola

- **GIVEN** el estado semilla (u1 es `USUARIO`)
- **WHEN** u1 hace `GET /api/incidencias`
- **THEN** la respuesta es 409 con `code` "ROL_NO_AUTORIZADO" y `message` no vacío; y, como control, u4 con la misma petición `GET /api/incidencias?estado=ABIERTA` obtiene 200

#### Scenario: [US-29] CA6 un GESTOR no puede ver la cola

- **GIVEN** el estado semilla (u5 es `GESTOR`)
- **WHEN** u5 hace `GET /api/incidencias`
- **THEN** la respuesta es 409 con `code` "ROL_NO_AUTORIZADO" y `message` no vacío

### Requirement: Estado de la cola dentro del ciclo de vida

El sistema MUST rechazar con HTTP 422 y `{ code: "VALIDATION_ERROR", message }` un `GET /api/incidencias` de un `OPERARIO` cuyo `estado` no sea uno de `ABIERTA`, `EN_REPARACION`, `RESUELTA`. (Origen: E4 R9 (estados del ciclo de vida), [US-29]; la épica no define código para la entrada inválida: decisión de equipo `VALIDATION_ERROR`)

#### Scenario: [US-29] CA7 estado fuera del ciclo de vida

- **GIVEN** el estado semilla (u4 es `OPERARIO`)
- **WHEN** u4 hace `GET /api/incidencias?estado=CERRADA`
- **THEN** la respuesta es 422 con `code` "VALIDATION_ERROR" y `message` no vacío; y, como control, `GET /api/incidencias?estado=ABIERTA` del mismo u4 responde 200
