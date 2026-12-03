## ADDED Requirements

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

## Fuera de alcance de esta historia

Sin criterio de aceptación en [US-26]; no se verifican con tests y no son requisitos de esta spec. Las decisiones de implementación quedan en `design.md`.

- Efectos sobre el vehículo, reservas y préstamos (R5, R6, R7): [US-27] y [US-28]. En esta historia el reporte no modifica `vehiculo`, `reserva` ni `prestamo`.
- Cola, cambio de estado, resolución y panel (R8 a R11 y KPI): [US-29] a [US-32].
- Orden de evaluación cuando fallan varias reglas a la vez: sin CA. Se fija en `design.md` (tipo del catálogo, R1, R2, R3, R4).
- Incidencia `EN_REPARACION` frente a R3: la épica dice "sin resolver"; sin CA, se trata como sin resolver (design).
- Cabecera `X-Usuario-Id` ausente o usuario desconocido (422 `VALIDATION_ERROR`) y vehículo inexistente (404 `NOT_FOUND`), como en US-6: sin CA.
- Qué rol puede reportar: la épica solo dice que reportan los usuarios; no se restringe por rol.
