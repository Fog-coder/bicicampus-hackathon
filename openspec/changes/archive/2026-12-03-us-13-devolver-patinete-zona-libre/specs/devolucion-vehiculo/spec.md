## MODIFIED Requirements

### Requirement: Orden de validación

El sistema MUST evaluar primero la entrada (422 `VALIDATION_ERROR`: cuerpo sin `estacionId` ni `zonaId`, cuerpo con ambos, y `zonaId` inexistente; estos dos últimos tras comprobar que el préstamo existe, 404 `NOT_FOUND`) y después las reglas, devolviendo el `code` de la primera que falla, en este orden: con `{ estacionId }` (devolución en estación) R7 `NO_ES_TITULAR`, R8 `ESTACION_NO_OPERATIVA`, R9 `ESTACION_LLENA`; con `{ zonaId }` (devolución libre) R7 `NO_ES_TITULAR`, después `DEVOLUCION_LIBRE_NO_PERMITIDA`, después `ZONA_PROHIBIDA`, después `DEVOLUCION_LIBRE_BLOQUEADA`. El orden de la devolución libre se expresa en la función pura `validarDevolucionLibre`. (Origen: E2 "Si fallan varias reglas…", CR1 "Orden de validación al devolver", [US-9], [US-13])

#### Scenario: [US-9] CA7 R7 antes que R8

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 y "ST-09" con `activa = 0` (semilla)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-09" }`
- **THEN** la respuesta es 409 con `{ "code": "NO_ES_TITULAR" }` (no `ESTACION_NO_OPERATIVA`)

#### Scenario: [US-13] CA7 solo el titular devuelve, también en zona

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 sobre el patinete P-001 (fila PRE del design)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-02" }`
- **THEN** la respuesta es 409 con `{ "code": "NO_ES_TITULAR" }` y `message` no vacío (no `ZONA_PROHIBIDA`); el préstamo PRE-T1 sigue `EN_CURSO`; y, como control, u1 con `{ "zonaId": "Z-01" }` sobre el mismo préstamo responde 200

#### Scenario: [US-13] CA8 DEVOLUCION_LIBRE_NO_PERMITIDA antes que ZONA_PROHIBIDA y DEVOLUCION_LIBRE_BLOQUEADA

- **GIVEN** que u2 tiene 3 devoluciones libres en los últimos 7 días (filas LIBRES(u2, 3) del design) y la bici B-001 EN_CURSO (PRE(u2, B-001))
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-02" }`
- **THEN** la respuesta es 409 con `{ "code": "DEVOLUCION_LIBRE_NO_PERMITIDA" }` y `message` no vacío (no `ZONA_PROHIBIDA` ni `DEVOLUCION_LIBRE_BLOQUEADA`); el préstamo PRE-T1 sigue `EN_CURSO`

#### Scenario: [US-13] CA9 ZONA_PROHIBIDA antes que DEVOLUCION_LIBRE_BLOQUEADA

- **GIVEN** que u2 tiene 3 devoluciones libres en los últimos 7 días (LIBRES(u2, 3)) y el patinete P-001 EN_CURSO (PRE(u2, P-001))
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-02" }`
- **THEN** la respuesta es 409 con `{ "code": "ZONA_PROHIBIDA" }` y `message` no vacío (no `DEVOLUCION_LIBRE_BLOQUEADA`); y, como control, con `{ "zonaId": "Z-03" }` el mismo préstamo responde 409 `DEVOLUCION_LIBRE_BLOQUEADA`

#### Scenario: [US-13] CA9b orden en la función pura

- **GIVEN** la función `validarDevolucionLibre` con titular correcto (`usuarioId = titularId = 'u2'`)
- **WHEN** se llama con `tipo = 'BICI'`, `zona = { tipo: 'PROHIBIDA' }` y `devolucionesLibresEnVentana = 3`; con `tipo = 'PATINETE'`, `zona = { tipo: 'PROHIBIDA' }` y `devolucionesLibresEnVentana = 3`; con `tipo = 'PATINETE'`, `zona = { tipo: 'LIBRE' }` y `devolucionesLibresEnVentana = 3`; y con `usuarioId = 'u1'`, `titularId = 'u2'`, `tipo = 'BICI'`, `zona = { tipo: 'PROHIBIDA' }` y `devolucionesLibresEnVentana = 3`
- **THEN** devuelve `'DEVOLUCION_LIBRE_NO_PERMITIDA'`, `'ZONA_PROHIBIDA'`, `'DEVOLUCION_LIBRE_BLOQUEADA'` y `'NO_ES_TITULAR'` respectivamente

## ADDED Requirements

### Requirement: Entrada sin estación ni zona

El sistema MUST rechazar con HTTP 422 y `code = VALIDATION_ERROR` una petición de devolución sin `estacionId` ni `zonaId`, sin modificar nada. (Origen: decisión de equipo, la épica y CR1 no definen código, [US-13]; sustituye a [US-9] CA10)

#### Scenario: [US-13] CA11 sin estacionId ni zonaId

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 sobre B-001 (PRE por defecto)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con cuerpo `{}`
- **THEN** la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` y `message` no vacío; el préstamo PRE-T1 sigue `EN_CURSO`; y, como control, `{ "estacionId": "ST-05" }` hecho después por u1 responde 200

### Requirement: Zona inexistente o estación y zona a la vez

El sistema DEBE rechazar con HTTP 422 y `code = VALIDATION_ERROR`, sin modificar nada, una petición de devolución con `{ zonaId }` de una zona que no existe en la tabla `zona`, y una con `estacionId` y `zonaId` a la vez (se exige exactamente uno de los dos). Ambas comprobaciones van antes de cualquier regla de negocio (incluida `NO_ES_TITULAR`) y después de la comprobación de que el préstamo existe. `ZONA_PROHIBIDA` queda solo para zonas existentes de tipo `PROHIBIDA`. (Origen: decisión de la Puerta 2, la épica y CR1 no definen código, [US-13])

#### Scenario: [US-13] CA12 zona inexistente

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 sobre P-017 (PRE(u1, P-017, ST-06, `2026-12-01T08:40:00.000Z`)) y que la zona "Z-99" no existe
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-99" }`
- **THEN** la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` y `message` no vacío (no `ZONA_PROHIBIDA`); el préstamo PRE-T1 sigue `EN_CURSO` con `fin = NULL` y P-017 sigue `EN_USO`; u2 con `{ "zonaId": "Z-99" }` sobre el mismo préstamo también recibe 422 `VALIDATION_ERROR` (no `NO_ES_TITULAR`); y, como control, u1 con `{ "zonaId": "Z-01" }` responde 200

#### Scenario: [US-13] CA13 estacionId y zonaId a la vez

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 sobre P-017 (PRE(u1, P-017, ST-06, `2026-12-01T08:40:00.000Z`))
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05", "zonaId": "Z-01" }`
- **THEN** la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` y `message` no vacío; el préstamo PRE-T1 sigue `EN_CURSO` con `fin = NULL` y P-017 sigue `EN_USO`; u2 con el mismo cuerpo también recibe 422 `VALIDATION_ERROR` (no `NO_ES_TITULAR`); y, como control, u1 con `{ "estacionId": "ST-05" }` responde 200

### Requirement: Devolución libre de un patinete en zona (C2)

Convenciones: las de la capacidad (reloj `now` inyectado, `Europe/Madrid`, `X-Usuario-Id`, errores de negocio 409 con `{ code, message }` y `message` no vacío); el estado de partida es `seed(db)` de E1 con las zonas Z-01 (`LIBRE`), Z-02 (`PROHIBIDA`) y Z-03 (`LIBRE`) más las filas del design de este change.

El sistema DEBE, ante `POST /api/prestamos/:id/devolver` con `{ "zonaId" }` de una zona `LIBRE`, hecho por el titular con un vehículo de tipo PATINETE y dentro del límite de 3 devoluciones libres, responder 200 con el Prestamo `{ id, codigo, vehiculoId, usuarioId, estacionOrigenId, estacionDestinoId, inicio, fin, minutos, estado, excedido }` con `estacionDestinoId = null`, `estado = FINALIZADO`, `fin = now` y `minutos` calculado como en la devolución en estación (redondeado hacia arriba); guardar en la fila `prestamo` `estado = FINALIZADO`, `fin`, `minutos`, `estacion_destino_id = NULL` y `zona_destino_id = zonaId`; y pasar el vehículo a `estado = FUERA_DE_ESTACION` con `estacion_id = NULL`, `zona_id = zonaId` y `bateria` según R11 (`bateriaTrasDevolucion`). Una devolución libre rechazada NO DEBE modificar nada. (Origen: CR1 C2, ejemplo del CR, [US-13])

#### Scenario: [US-13] CA1 devolución libre correcta

- **GIVEN** que u1 desbloqueó P-017 (batería 20, semilla en `ST-06`) a las 09:40 (PRE(u1, P-017, ST-06, `2026-12-01T08:40:00.000Z`)) y el reloj está a las 09:50 (`2026-12-01T08:50:00.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-01" }`
- **THEN** la respuesta es 200 con `id = "PRE-T1"`, `codigo = "BC-T001"`, `vehiculoId = "P-017"`, `usuarioId = "u1"`, `estacionOrigenId = "ST-06"`, `estacionDestinoId = null`, `inicio = "2026-12-01T08:40:00.000Z"`, `fin = "2026-12-01T08:50:00.000Z"`, `minutos = 10`, `estado = "FINALIZADO"` y `excedido = false`; la fila `prestamo` PRE-T1 tiene `estado = FINALIZADO`, `minutos = 10`, `estacion_destino_id = NULL` y `zona_destino_id = Z-01`; y P-017 tiene en `vehiculo` `estado = "FUERA_DE_ESTACION"`, `estacion_id = NULL`, `zona_id = "Z-01"` y `bateria = 17`

### Requirement: Solo los patinetes se devuelven en zona (C2)

El sistema DEBE rechazar con HTTP 409 y `code = DEVOLUCION_LIBRE_NO_PERMITIDA` la devolución con `{ zonaId }` de un vehículo de tipo BICI, sin modificar nada: el préstamo sigue `EN_CURSO` y el vehículo `EN_USO`. (Origen: CR1 C2, [US-13])

#### Scenario: [US-13] CA2 una bici no puede devolverse en zona

- **GIVEN** que u1 tiene la bici B-001 EN_CURSO (PRE(u1, B-001, ST-01, `2026-12-01T08:10:00.000Z`))
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-01" }`
- **THEN** la respuesta es 409 con `{ "code": "DEVOLUCION_LIBRE_NO_PERMITIDA" }` y `message` no vacío; el préstamo PRE-T1 sigue `EN_CURSO` con `fin = NULL`; B-001 sigue `EN_USO` con `zona_id = NULL`; y, como control, `{ "estacionId": "ST-05" }` hecho después por u1 responde 200

### Requirement: Zona prohibida (C3)

El sistema DEBE rechazar con HTTP 409 y `code = ZONA_PROHIBIDA` la devolución de un patinete con `{ zonaId }` de una zona de tipo `PROHIBIDA`, sin modificar nada: el préstamo sigue `EN_CURSO` y el patinete `EN_USO`. (Origen: CR1 C3, [US-13])

#### Scenario: [US-13] CA3 zona prohibida

- **GIVEN** que u1 tiene P-017 EN_CURSO (PRE(u1, P-017, ST-06, `2026-12-01T08:40:00.000Z`)) y Z-02 es `PROHIBIDA` (semilla)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-02" }`
- **THEN** la respuesta es 409 con `{ "code": "ZONA_PROHIBIDA" }` y `message` no vacío; el préstamo PRE-T1 sigue `EN_CURSO` con `fin = NULL`; P-017 sigue `EN_USO` con `zona_id = NULL`; y, como control, `{ "zonaId": "Z-01" }` hecho después por u1 responde 200

### Requirement: Máximo 3 devoluciones libres en 7×24 h (C6)

El sistema DEBE contar como devoluciones libres de un usuario sus préstamos `FINALIZADO` con `zona_destino_id` no nulo cuyo `fin` esté en la ventana móvil de 7×24 h que termina en `now` (`now − fin < 7 × 24 h` y `fin <= now`); y DEBE rechazar con HTTP 409 y `code = DEVOLUCION_LIBRE_BLOQUEADA` la devolución libre cuando el usuario ya tiene 3 o más en esa ventana, sin modificar nada, y aceptarla con 2 o menos. Las devoluciones en estación y las de otros usuarios NO cuentan. El recuento se expresa en la función pura `contarDevolucionesLibres(fines, now)`. (Origen: CR1 C6, decisión de la Puerta 1, [US-13])

#### Scenario: [US-13] CA4 tercera devolución libre en 7 días permitida

- **GIVEN** que u2 ha hecho 2 devoluciones libres en los últimos 7 días (LIBRES(u2, 2)) y tiene el patinete P-001 EN_CURSO (PRE(u2, P-001, ST-01, `2026-12-01T08:40:00.000Z`))
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-03" }`
- **THEN** la respuesta es 200 con `estado = "FINALIZADO"` y `minutos = 10`; y P-001 tiene `estado = "FUERA_DE_ESTACION"` y `zona_id = "Z-03"`

#### Scenario: [US-13] CA5 cuarta devolución libre en 7 días bloqueada

- **GIVEN** que u2 ya hizo 3 devoluciones libres en los últimos 7 días (LIBRES(u2, 3)) y tiene el patinete P-001 EN_CURSO (PRE(u2, P-001, ST-01, `2026-12-01T08:40:00.000Z`))
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-03" }`
- **THEN** la respuesta es 409 con `{ "code": "DEVOLUCION_LIBRE_BLOQUEADA" }` y `message` no vacío; el préstamo PRE-T1 sigue `EN_CURSO` con `fin = NULL`; P-001 sigue `EN_USO` con `zona_id = NULL`; y, como control, u2 devolviendo ese mismo préstamo con `{ "estacionId": "ST-05" }` responde 200

#### Scenario: [US-13] CA6 las devoluciones libres de hace más de 7 días no cuentan

- **GIVEN** que u2 hizo 3 devoluciones libres hace más de 7 días (LIBRES_ANTIGUAS(u2, 3), con `fin` `2026-11-23T10:00:00.000Z`, 7 días y 22 h 50 min antes de `now`) y tiene el patinete P-001 EN_CURSO (PRE(u2, P-001, ST-01, `2026-12-01T08:40:00.000Z`))
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-03" }`
- **THEN** la respuesta es 200 con `estado = "FINALIZADO"`; y P-001 tiene `estado = "FUERA_DE_ESTACION"` y `zona_id = "Z-03"`

#### Scenario: [US-13] CA6b ventana móvil y umbral en las funciones puras

- **GIVEN** `now = 2026-12-01T08:50:00.000Z`
- **WHEN** se llama a `contarDevolucionesLibres` con los `fin` `2026-11-30T10:00:00.000Z`, `2026-11-24T09:00:00.000Z` (6 d 23 h 50 min antes), `2026-11-24T08:00:00.000Z` (7 d 0 h 50 min antes) y `2026-11-23T10:00:00.000Z`; y a `validarDevolucionLibre` (titular correcto, `tipo = 'PATINETE'`, `zona = { tipo: 'LIBRE' }`) con `devolucionesLibresEnVentana` 2 y después 3
- **THEN** `contarDevolucionesLibres` devuelve 2, y `validarDevolucionLibre` devuelve `null` con 2 y `'DEVOLUCION_LIBRE_BLOQUEADA'` con 3

### Requirement: La devolución en estación no cambia ni cuenta como libre (C2)

El sistema DEBE seguir resolviendo `POST /api/prestamos/:id/devolver` con `{ "estacionId" }` como antes de este cambio (R7, R8, R9, R10, R11 y R12), también para un PATINETE: el vehículo queda `DISPONIBLE` en la estación con `zona_id = NULL`, el préstamo guarda `zona_destino_id = NULL` y la devolución NO cuenta para el límite de devoluciones libres. (Origen: CR1 C2, [US-13])

#### Scenario: [US-13] CA10 la devolución en estación no cuenta como libre

- **GIVEN** que u2 tiene 2 devoluciones libres en los últimos 7 días (LIBRES(u2, 2)) y el patinete P-017 EN_CURSO (PRE(u2, P-017, ST-06, `2026-12-01T08:40:00.000Z`))
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` y después, insertada la fila PRE2(u2, P-001, ST-01, `2026-12-01T08:40:00.000Z`) (id `PRE-T2`, código `BC-T002`), hace `POST /api/prestamos/PRE-T2/devolver` con `{ "zonaId": "Z-03" }`
- **THEN** la primera respuesta es 200 con `estado = "FINALIZADO"`, `estacionDestinoId = "ST-05"` y `minutos = 10`, P-017 tiene `estado = "DISPONIBLE"`, `estacion_id = "ST-05"`, `zona_id = NULL` y `bateria = 17`, y la fila PRE-T1 tiene `zona_destino_id = NULL`; y la segunda respuesta es 200 (si la devolución en estación hubiera contado, u2 tendría 3 y recibiría 409 `DEVOLUCION_LIBRE_BLOQUEADA`)

## REMOVED Requirements

### Requirement: Entrada inválida

**Motivo**: su único escenario, [US-9] CA10 (`sin estacionId`), queda invalidado por CR1: `{ zonaId }` ya es una entrada válida. **Migración**: lo sustituye el requisito "Entrada sin estación ni zona" con [US-13] CA11 (`{}` → 422 `VALIDATION_ERROR`).
