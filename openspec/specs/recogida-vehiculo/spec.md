# recogida-vehiculo Specification

## Purpose

TBD - created by archiving change us-17-recoger-vehiculo. Update Purpose after archive.

## Requirements

### Requirement: El operario recoge un vehículo fuera de estación (C7)

Convenciones: origen CR1 C7 (épica `docs/epicas/CR1.md`), historia [US-17] (issue #59); el usuario actúa con la cabecera `X-Usuario-Id`; el estado de partida es `seed(db)` de E1 (u1 USUARIO, u4 OPERARIO) más las filas que diga cada escenario; todo error de negocio responde con `{ "code", "message" }` y `message` no vacío. La recogida no usa el reloj.

El sistema DEBE, ante `POST /api/vehiculos/:id/recoger` con `{ "estacionId" }` hecho por un usuario con rol `OPERARIO`, sobre un vehículo con `estado = FUERA_DE_ESTACION` y una estación activa con al menos un dock libre, responder 200 con `{ id, tipo, estacionId, estado, bateria, zonaId }` del vehículo ya recogido (`estado = "DISPONIBLE"`, `estacionId = estacionId`, `zonaId = null`, `bateria` sin cambios) y guardar en `vehiculo` `estado = DISPONIBLE`, `estacion_id = estacionId` y `zona_id = NULL`. Un patinete recogido con batería menor de 20 NO DEBE ser reservable (`reservable = false` en `GET /api/vehiculos`, E2 R5). (Origen: CR1 C7, E2 R5, [US-17])

#### Scenario: [US-17] CA1 recogida correcta

- **GIVEN** P-017 `FUERA_DE_ESTACION` en "Z-01" con batería 17 % (el test hace `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01', bateria = 17 WHERE id = 'P-017'` tras `seed(db)`) y "ST-02" con 3 docks libres (semilla: capacidad 14, 11 vehículos)
- **WHEN** u4 (OPERARIO) hace `POST /api/vehiculos/P-017/recoger` con `{ "estacionId": "ST-02" }`
- **THEN** la respuesta es 200 con `{ "id": "P-017", "tipo": "PATINETE", "estacionId": "ST-02", "estado": "DISPONIBLE", "bateria": 17, "zonaId": null }`; la fila `vehiculo` P-017 tiene `estado = 'DISPONIBLE'`, `estacion_id = 'ST-02'`, `zona_id = NULL` y `bateria = 17`; y `GET /api/vehiculos?tipo=PATINETE` devuelve P-017 con `estado = "DISPONIBLE"`, `estacionId = "ST-02"` y `reservable = false`

### Requirement: Solo el operario recoge (C7)

El sistema DEBE rechazar con HTTP 409 y `code = ROL_NO_AUTORIZADO` la recogida hecha por un usuario cuyo rol no sea `OPERARIO`, sin modificar nada. (Origen: CR1 C7, [US-17])

#### Scenario: [US-17] CA2 un usuario normal no recoge

- **GIVEN** P-017 `FUERA_DE_ESTACION` en "Z-01" con batería 17 (UPDATE de CA1)
- **WHEN** u1 (USUARIO) hace `POST /api/vehiculos/P-017/recoger` con `{ "estacionId": "ST-02" }`
- **THEN** la respuesta es 409 con `{ "code": "ROL_NO_AUTORIZADO" }` y `message` no vacío; P-017 sigue con `estado = 'FUERA_DE_ESTACION'`, `estacion_id = NULL` y `zona_id = 'Z-01'`; y, como control, la misma petición hecha después por u4 responde 200

### Requirement: Estación con dock libre (C7, E2 R9)

El sistema DEBE rechazar con HTTP 409 y `code = ESTACION_LLENA` la recogida hacia una estación activa con `docksLibres = 0` (E1 R2: `capacidad` menos los vehículos `DISPONIBLE`, `RESERVADO` y `AVERIADO` presentes) y aceptarla con `docksLibres >= 1`, sin modificar nada cuando se rechaza. La regla se expresa en la función pura `validarRecogida`. (Origen: CR1 C7, E2 R9, [US-17])

#### Scenario: [US-17] CA3 estación llena

- **GIVEN** P-017 `FUERA_DE_ESTACION` (UPDATE de CA1) y "ST-07" (capacidad 12) con 12 vehículos presentes: los 6 de la semilla más las 6 filas `vehiculo` que el test inserta tras `seed(db)` (`B-901` a `B-906`, `tipo = 'BICI'`, `estacion_id = 'ST-07'`, `estado = 'DISPONIBLE'`, `bateria = NULL`)
- **WHEN** u4 hace `POST /api/vehiculos/P-017/recoger` con `{ "estacionId": "ST-07" }`
- **THEN** la respuesta es 409 con `{ "code": "ESTACION_LLENA" }` y `message` no vacío; P-017 sigue `FUERA_DE_ESTACION` con `estacion_id = NULL` y `zona_id = 'Z-01'`; y, como control, u4 con `{ "estacionId": "ST-02" }` responde 200

#### Scenario: [US-17] CA3b límite del dock libre en la función pura

- **GIVEN** un OPERARIO, un vehículo `FUERA_DE_ESTACION` y una estación activa
- **WHEN** se llama a `validarRecogida` con `docksLibres = 1` y después con `docksLibres = 0`
- **THEN** la primera devuelve `null` y la segunda devuelve `'ESTACION_LLENA'`

### Requirement: Estación operativa (C7, E2 R8)

El sistema DEBE rechazar con HTTP 409 y `code = ESTACION_NO_OPERATIVA` la recogida hacia una estación con `activa = false`, sin modificar nada. (Origen: CR1 C7, E2 R8, [US-17])

#### Scenario: [US-17] CA4 estación no operativa

- **GIVEN** P-017 `FUERA_DE_ESTACION` (UPDATE de CA1) y "ST-09" con `activa = 0` (semilla)
- **WHEN** u4 hace `POST /api/vehiculos/P-017/recoger` con `{ "estacionId": "ST-09" }`
- **THEN** la respuesta es 409 con `{ "code": "ESTACION_NO_OPERATIVA" }` y `message` no vacío; P-017 sigue `FUERA_DE_ESTACION` con `estacion_id = NULL`; y, como control, u4 con `{ "estacionId": "ST-02" }` responde 200

### Requirement: Entrada sin estación

El sistema DEBE rechazar con HTTP 422 y `code = VALIDATION_ERROR` una recogida cuyo cuerpo no tenga `estacionId` (cadena no vacía), sin modificar nada. (Origen: decisión de equipo, la épica y CR1 no definen código, [US-17])

#### Scenario: [US-17] CA5 sin estacionId

- **GIVEN** P-017 `FUERA_DE_ESTACION` (UPDATE de CA1)
- **WHEN** u4 hace `POST /api/vehiculos/P-017/recoger` con cuerpo `{}`
- **THEN** la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` y `message` no vacío; P-017 sigue `FUERA_DE_ESTACION`; y, como control, `{ "estacionId": "ST-02" }` hecho después por u4 responde 200

### Requirement: Solo se recoge un vehículo fuera de estación (C7)

El sistema DEBE rechazar con HTTP 409 y `code = VEHICULO_NO_DISPONIBLE` la recogida de un vehículo cuyo `estado` no sea `FUERA_DE_ESTACION`, sin modificar nada. (Origen: CR1 C7, decisión 2 de la Puerta 1, [US-17])

#### Scenario: [US-17] CA6 vehículo que no está fuera de estación

- **GIVEN** el estado semilla: P-017 `DISPONIBLE` en "ST-06" con batería 20 y B-060 `AVERIADO` en su estación
- **WHEN** u4 hace `POST /api/vehiculos/P-017/recoger` con `{ "estacionId": "ST-02" }` y después `POST /api/vehiculos/B-060/recoger` con `{ "estacionId": "ST-02" }`
- **THEN** ambas respuestas son 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }` y `message` no vacío; P-017 sigue con `estado = 'DISPONIBLE'` y `estacion_id = 'ST-06'`, y B-060 sigue `AVERIADO`; y, como control, tras el UPDATE de CA1 sobre P-017, la misma petición de u4 sobre P-017 responde 200

### Requirement: Orden de validación

El sistema DEBE evaluar primero la entrada (422 `VALIDATION_ERROR`: cuerpo sin `estacionId`) y después las reglas, devolviendo el `code` de la primera que falla en este orden: `ROL_NO_AUTORIZADO`, `VEHICULO_NO_DISPONIBLE`, `ESTACION_NO_OPERATIVA`, `ESTACION_LLENA`. El orden de las reglas se expresa en la función pura `validarRecogida`. (Origen: decisión del equipo en la Puerta 1, no es un CA de la historia, [US-17])

#### Scenario: [US-17] CA7 orden en la función pura y cuerpo antes que rol

- **GIVEN** u1 (USUARIO), P-017 `FUERA_DE_ESTACION` (UPDATE de CA1) y la función `validarRecogida`
- **WHEN** u1 hace `POST /api/vehiculos/P-017/recoger` con `{}`; y se llama a `validarRecogida` con `rol = 'USUARIO'`, `estadoVehiculo = 'DISPONIBLE'`, `estacion = null`, `docksLibres = 0`; con `rol = 'OPERARIO'`, `estadoVehiculo = 'DISPONIBLE'`, `estacion = { activa: false }`, `docksLibres = 0`; con `rol = 'OPERARIO'`, `estadoVehiculo = 'FUERA_DE_ESTACION'`, `estacion = { activa: false }`, `docksLibres = 0`; y con `rol = 'OPERARIO'`, `estadoVehiculo = 'FUERA_DE_ESTACION'`, `estacion = { activa: true }`, `docksLibres = 0`
- **THEN** la petición HTTP responde 422 con `{ "code": "VALIDATION_ERROR" }` (no `ROL_NO_AUTORIZADO`) y la función devuelve `'ROL_NO_AUTORIZADO'`, `'VEHICULO_NO_DISPONIBLE'`, `'ESTACION_NO_OPERATIVA'` y `'ESTACION_LLENA'` respectivamente
