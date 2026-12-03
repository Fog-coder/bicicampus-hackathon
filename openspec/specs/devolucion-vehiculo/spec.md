# devolucion-vehiculo Specification

## Purpose

TBD - created by archiving change us-9-devolver-vehiculo. Update Purpose after archive.

## Requirements

### Requirement: Finalizar el préstamo al devolver (R10)

Convenciones de la capacidad (origen: épica E2, historia [US-9], issue #46; heredadas de `desbloqueo-vehiculo`): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el reloj está en martes 1-dic-2026 09:50 y el estado es el de `seed(db)` de E1 más el préstamo PRE del design; el usuario actúa con la cabecera `X-Usuario-Id`; todo error de negocio responde HTTP 409 con `{ "code", "message" }` y `message` es un texto no vacío.

El sistema DEBE, ante `POST /api/prestamos/:id/devolver` con `{ "estacionId" }` de una estación activa con al menos un dock libre y hecho por el titular, responder 200 con el Prestamo `{ id, codigo, vehiculoId, usuarioId, estacionOrigenId, estacionDestinoId, inicio, fin, minutos, estado, excedido }`, guardarlo con `estado = FINALIZADO`, `fin = now`, `estacionDestinoId = estacionId` y `minutos` = duración `fin - inicio` en minutos redondeada hacia arriba, y pasar el vehículo a `DISPONIBLE` con `estacion_id = estacionId`, salvo que el vehículo tenga alguna incidencia `GRAVE` sin resolver (`estado` distinto de `RESUELTA`, de cualquier usuario), en cuyo caso queda `AVERIADO` con `estacion_id = estacionId`. Una incidencia `LEVE`, o una `GRAVE` ya `RESUELTA`, no impide que quede `DISPONIBLE`. El criterio se expresa en la función pura `estadoAlDevolver`. (Origen: E2 R10, diccionario `Prestamo`, [US-9]; E4 R5 y R6, [US-27])

El sistema MUST permitir devolver a cualquier hora, también después de las 22:00. (Origen: E2 "Cualquier préstamo se puede devolver…", [US-9])

El sistema MUST dejar al usuario libre para un nuevo préstamo o reserva tras devolver (R4 deja de contar el préstamo finalizado). (Origen: E2 R10, R4, [US-9])

#### Scenario: [US-9] CA1 devolución correcta

- **GIVEN** que u1 desbloqueó B-001 en "ST-01" a las 09:10 (fila PRE del design, `inicio` `2026-12-01T08:10:00.000Z`) y el reloj está a las 09:50
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `id = "PRE-T1"`, `codigo = "BC-T001"`, `vehiculoId = "B-001"`, `usuarioId = "u1"`, `estacionOrigenId = "ST-01"`, `estacionDestinoId = "ST-05"`, `inicio = "2026-12-01T08:10:00.000Z"`, `fin = "2026-12-01T08:50:00.000Z"`, `minutos = 40`, `estado = "FINALIZADO"` y `excedido = false`; la fila `prestamo` PRE-T1 tiene esos mismos valores (`estado = FINALIZADO`, `minutos = 40`, `estacion_destino_id = ST-05`, `fin` 09:50 Madrid) y B-001 tiene `estado = "DISPONIBLE"` y `estacion_id = "ST-05"` en la tabla `vehiculo`

#### Scenario: [US-9] CA2 los minutos se redondean hacia arriba

- **GIVEN** el préstamo PRE-T1 con `inicio` `2026-12-01T08:10:00.000Z` y el reloj a las 09:50:30 (`2026-12-01T08:50:30.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 41` y `estado = "FINALIZADO"`

#### Scenario: [US-9] CA2b redondeo en la función pura

- **GIVEN** `inicio` `2026-12-01T08:10:00.000Z`
- **WHEN** se llama a `calcularMinutos(inicio, fin)` con `fin` `2026-12-01T08:50:00.000Z`, con `fin` `2026-12-01T08:50:00.001Z` y con `fin` igual a `inicio`
- **THEN** devuelve 40, 41 y 0 respectivamente

#### Scenario: [US-9] CA8 devolver después del cierre del servicio

- **GIVEN** el reloj a las 22:30 (`2026-12-01T21:30:00.000Z`) y el préstamo PRE-T1 de u1 con `inicio` `2026-12-01T20:00:00.000Z` (21:00 Madrid)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `estado = "FINALIZADO"` y `minutos = 90`; y la fila `prestamo` PRE-T1 tiene `estado = FINALIZADO`

#### Scenario: [US-9] CA9 al devolver, el usuario queda libre

- **GIVEN** que u1 devolvió B-001 con éxito (escenario CA1) y B-002 está DISPONIBLE (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-002/reservar`
- **THEN** la respuesta es 201 con `vehiculoId = "B-002"` y `usuarioId = "u1"`

#### Scenario: [US-27] CA6 al devolver un vehículo con avería grave queda averiado

- **GIVEN** el estado semilla, el reloj a las 09:10 y que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201, el préstamo `EN_CURSO` con `id` = `<prestamoId>`, B-006 `EN_USO`) y después `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` (201), con el reloj avanzado a las 09:22 (`2026-12-01T08:22:00.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/<prestamoId>/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `vehiculoId = "B-006"`, `estado = "FINALIZADO"`, `minutos = 12` y `estacionDestinoId = "ST-05"`; y B-006 tiene en `vehiculo` `estado = "AVERIADO"` (no `DISPONIBLE`) y `estacion_id = "ST-05"`

#### Scenario: [US-27] CA7 al devolver con avería leve queda disponible

- **GIVEN** el estado semilla, el reloj a las 09:10 y que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201, préstamo `EN_CURSO` con `id` = `<prestamoId>`) y después `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera floja" }` (201), con el reloj avanzado a las 09:22
- **WHEN** u1 hace `POST /api/prestamos/<prestamoId>/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `estado = "FINALIZADO"`; B-006 tiene `estado = "DISPONIBLE"` y `estacion_id = "ST-05"`; y, como control, en una BD nueva con la misma secuencia pero reportando `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` en lugar de `LUCES`, la devolución deja B-006 `AVERIADO` (escenario CA6)

#### Scenario: [US-27] CA6b estado al devolver en la función pura

- **GIVEN** la función `estadoAlDevolver(incidencias)` con `incidencias` la lista `{ gravedad, estado }` de las incidencias del vehículo
- **WHEN** se llama con `[]`, `[{ gravedad: 'GRAVE', estado: 'ABIERTA' }]`, `[{ gravedad: 'GRAVE', estado: 'EN_REPARACION' }]`, `[{ gravedad: 'GRAVE', estado: 'RESUELTA' }]`, `[{ gravedad: 'LEVE', estado: 'ABIERTA' }]` y `[{ gravedad: 'LEVE', estado: 'ABIERTA' }, { gravedad: 'GRAVE', estado: 'ABIERTA' }]`
- **THEN** devuelve `'DISPONIBLE'`, `'AVERIADO'`, `'AVERIADO'`, `'DISPONIBLE'`, `'DISPONIBLE'` y `'AVERIADO'` respectivamente

### Requirement: Solo el titular devuelve (R7)

El sistema MUST rechazar con HTTP 409 y `code = NO_ES_TITULAR` la devolución hecha por un usuario distinto del `usuarioId` del Prestamo, sin modificar nada. (Origen: E2 R7, [US-9])

#### Scenario: [US-9] CA3 otro usuario no puede devolver

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 sobre B-001 (fila PRE del design)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 409 con `{ "code": "NO_ES_TITULAR" }`; el préstamo PRE-T1 sigue `EN_CURSO` con `fin = NULL` y B-001 sigue `EN_USO` con `estacion_id = NULL`

### Requirement: Estación de devolución operativa (R8)

El sistema MUST rechazar con HTTP 409 y `code = ESTACION_NO_OPERATIVA` la devolución en una estación que no existe o que tiene `activa = false`, sin modificar nada. (Origen: E2 R8, [US-9])

#### Scenario: [US-9] CA4 estación en obras

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 y "ST-09" con `activa = 0` (semilla)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-09" }`
- **THEN** la respuesta es 409 con `{ "code": "ESTACION_NO_OPERATIVA" }`; y el préstamo PRE-T1 sigue `EN_CURSO`

#### Scenario: [US-9] CA5 estación inexistente

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-99" }`
- **THEN** la respuesta es 409 con `{ "code": "ESTACION_NO_OPERATIVA" }`; y el préstamo PRE-T1 sigue `EN_CURSO`

### Requirement: Dock libre en la estación (R9)

El sistema MUST rechazar con HTTP 409 y `code = ESTACION_LLENA` la devolución en una estación activa con `docksLibres = 0` (E1 R2: `capacidad` menos los vehículos `DISPONIBLE`, `RESERVADO` y `AVERIADO` presentes) y aceptarla con `docksLibres >= 1`. (Origen: E2 R9, E1 R2, [US-9])

#### Scenario: [US-9] CA6 estación sin docks libres

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 y "ST-07" (capacidad 12) con 12 vehículos presentes (semilla con 6 y filas LLENA del design)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-07" }`
- **THEN** la respuesta es 409 con `{ "code": "ESTACION_LLENA" }`; el préstamo PRE-T1 sigue `EN_CURSO` y B-001 sigue `EN_USO` con `estacion_id = NULL`

#### Scenario: [US-9] CA6b límite del dock libre en la función pura

- **GIVEN** una estación activa
- **WHEN** se llama a `validarDevolucion` (titular correcto) con `docksLibres = 1` y después con `docksLibres = 0`
- **THEN** la primera devuelve `null` y la segunda devuelve `"ESTACION_LLENA"`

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

### Requirement: Batería del patinete al devolver (R11)

Convenciones: las de la capacidad (reloj `now` inyectado, `Europe/Madrid`, `X-Usuario-Id`, fila PRE del design de este change, devolución en `ST-05` activa con docks libres salvo que se diga otra cosa).

El sistema DEBE, al devolver con éxito un vehículo de tipo PATINETE, guardar su `bateria` como `max(0, bateria − ⌊minutos / 3⌋)` con `minutos` el valor calculado en la devolución (redondeado hacia arriba, R10), y NO DEBE cambiar el valor de `bateria` de una BICI (que sigue `NULL`). El cálculo se expresa en la función pura `bateriaTrasDevolucion`. (Origen: E2 R11, [US-10])

#### Scenario: [US-10] CA1 la batería del patinete baja con el uso

- **GIVEN** que u1 desbloqueó P-017 (batería 20, semilla en `ST-06`) a las 09:10 (fila PRE con `inicio` `2026-12-01T08:10:00.000Z`) y el reloj está a las 09:20 (`2026-12-01T08:20:00.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 10` y `vehiculoId = "P-017"`; y P-017 tiene `bateria = 17` en la tabla `vehiculo`

#### Scenario: [US-10] CA2 el descuento usa la parte entera

- **GIVEN** P-001 con `bateria = 50` (el test hace `UPDATE vehiculo SET bateria = 50 WHERE id = 'P-001'`), la fila PRE sobre P-001 con `inicio` `2026-12-01T08:42:00.000Z` y el reloj a las 09:50 (`2026-12-01T08:50:00.000Z`, 8 minutos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 8`; y P-001 tiene `bateria = 48`

#### Scenario: [US-10] CA2b parte entera en la función pura

- **GIVEN** un patinete con batería 50
- **WHEN** se llama a `bateriaTrasDevolucion('PATINETE', 50, minutos)` con `minutos` 0, 2, 3, 5, 6 y 8, y a `bateriaTrasDevolucion('BICI', null, 40)`
- **THEN** devuelve 50, 50, 49, 49, 48 y 48 respectivamente, y `null` para la bici

#### Scenario: [US-10] CA3 la batería no baja de 0

- **GIVEN** P-001 con `bateria = 2` (el test hace `UPDATE vehiculo SET bateria = 2 WHERE id = 'P-001'`), la fila PRE sobre P-001 con `inicio` `2026-12-01T08:20:00.000Z` y el reloj a las 09:50 (30 minutos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 30`; y P-001 tiene `bateria = 0` (no negativa)

#### Scenario: [US-10] CA4 la bici no cambia de batería

- **GIVEN** B-001 con `bateria = NULL` (semilla) en la fila PRE con `inicio` `2026-12-01T08:10:00.000Z` (40 minutos) y el reloj a las 09:50; y como control, la fila PRE2 de u2 sobre P-017 con `inicio` `2026-12-01T08:20:00.000Z` (30 minutos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` y después u2 hace `POST /api/prestamos/PRE-T2/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la primera respuesta es 200 con `minutos = 40` y B-001 tiene `bateria = NULL` en la tabla `vehiculo`; y la segunda es 200 con P-017 `bateria = 10` (20 − ⌊30/3⌋)

### Requirement: Exceso de 4 h al devolver (R12)

El sistema DEBE, al devolver con éxito, responder y guardar el Prestamo con `excedido = true` si su duración supera 4 h (`minutos > 240`, comparación estricta) y `excedido = false` en caso contrario; un préstamo de exactamente 4 h (`minutos = 240`) NO se excede. El criterio se expresa en la función pura `superaLimite`. (Origen: E2 R12 y ejemplo «Exceso», [US-10])

#### Scenario: [US-10] CA5 préstamo que supera las 4 h

- **GIVEN** que u1 desbloqueó B-001 a las 09:10 (fila PRE con `inicio` `2026-12-01T08:10:00.000Z`) y el reloj está a las 13:30 (`2026-12-01T12:30:00.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 260`, `estado = "FINALIZADO"` y `excedido = true`; y la fila `prestamo` PRE-T1 tiene `excedido = 1`

#### Scenario: [US-10] CA6 préstamo de exactamente 4 h no se excede

- **GIVEN** el reloj a las 13:10 (`2026-12-01T12:10:00.000Z`), la fila PRE de u1 sobre B-001 con `inicio` `2026-12-01T08:10:00.000Z` (240 minutos exactos) y, como control, la fila PRE2 de u2 sobre B-002 con `inicio` `2026-12-01T08:09:59.999Z` (240 min y 1 ms)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` y después u2 hace `POST /api/prestamos/PRE-T2/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la primera respuesta es 200 con `minutos = 240` y `excedido = false`; y la segunda es 200 con `minutos = 241` y `excedido = true`

#### Scenario: [US-10] CA6b límite en la función pura

- **GIVEN** `inicio` `2026-12-01T08:10:00.000Z`
- **WHEN** se llama a `superaLimite(inicio, fin)` con `fin` `2026-12-01T12:10:00.000Z`, con `fin` `2026-12-01T12:10:00.001Z` y con `fin` `2026-12-01T12:30:00.000Z`
- **THEN** devuelve `false`, `true` y `true` respectivamente

#### Scenario: [US-10] CA7 préstamo corto no se excede

- **GIVEN** el reloj a las 09:50, la fila PRE de u1 sobre B-001 con `inicio` `2026-12-01T08:10:00.000Z` (40 minutos) y, como control, la fila PRE2 de u2 sobre B-002 con `inicio` `2026-12-01T04:30:00.000Z` (260 minutos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` y después u2 hace `POST /api/prestamos/PRE-T2/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la primera respuesta es 200 con `minutos = 40` y `excedido = false`; y la segunda es 200 con `minutos = 260` y `excedido = true`

### Requirement: Consultar el préstamo en curso del usuario

Convenciones: las de la capacidad (reloj `now` inyectado, `Europe/Madrid`, usuario por cabecera `X-Usuario-Id`, estado de `seed(db)` de E1 más las filas `prestamo` que diga cada escenario; las filas se insertan con `estacion_destino_id`, `fin` y `minutos` a `NULL` y `excedido = 0` salvo que se diga otra cosa). Origen: épica E2 (`## Wireframe orientativo`, bloque "Tu préstamo"), historia [US-11] (issue #48), decisión del DEV de añadir este endpoint para que la pantalla recupere el préstamo al abrirse.

El sistema MUST, ante `GET /api/prestamos/en-curso` con la cabecera `X-Usuario-Id` de un usuario existente, responder 200 con un cuerpo `{ "prestamo": <Prestamo> }` si ese usuario tiene un préstamo con `estado = EN_CURSO`, y `{ "prestamo": null }` si no lo tiene. El Prestamo tiene la misma forma que en la devolución: `{ id, codigo, vehiculoId, usuarioId, estacionOrigenId, estacionDestinoId, inicio, fin, minutos, estado, excedido }`, con `estacionDestinoId`, `fin` y `minutos` a `null` mientras está en curso. El sistema MUST NOT devolver préstamos con `estado = FINALIZADO` ni los de otros usuarios. El endpoint solo lee: no modifica ninguna fila. Una cabecera `X-Usuario-Id` ausente o de un usuario que no existe MUST responder 422 con `{ "code": "VALIDATION_ERROR", "message" }` (`message` no vacío), igual que `POST /api/vehiculos/:id/desbloquear`.

#### Scenario: [US-11] CA5a hay un préstamo en curso

- **GIVEN** la fila `prestamo` `id = 'PRE-T1'`, `codigo = 'BC-7K3Q'`, `vehiculo_id = 'B-001'`, `usuario_id = 'u1'`, `estacion_origen_id = 'ST-01'`, `inicio = '2026-12-01T08:10:00.000Z'`, `estado = 'EN_CURSO'` (el test la inserta tras `seed(db)` y pone B-001 en `EN_USO` con `estacion_id = NULL`)
- **WHEN** u1 hace `GET /api/prestamos/en-curso`
- **THEN** la respuesta es 200 con `prestamo` igual a `{ "id": "PRE-T1", "codigo": "BC-7K3Q", "vehiculoId": "B-001", "usuarioId": "u1", "estacionOrigenId": "ST-01", "estacionDestinoId": null, "inicio": "2026-12-01T08:10:00.000Z", "fin": null, "minutos": null, "estado": "EN_CURSO", "excedido": false }`; y, como control, con la misma fila u2 hace `GET /api/prestamos/en-curso` y responde 200 con `{ "prestamo": null }`

#### Scenario: [US-11] CA5b no hay préstamo en curso

- **GIVEN** el estado de `seed(db)` sin ninguna fila `prestamo` (u1 sin préstamos)
- **WHEN** u1 hace `GET /api/prestamos/en-curso`
- **THEN** la respuesta es 200 con el cuerpo exacto `{ "prestamo": null }`; y, como control, tras insertar la fila PRE-T1 de CA5a para u1, la misma petición responde 200 con `prestamo.id = "PRE-T1"`

#### Scenario: [US-11] CA5c no devuelve préstamos finalizados

- **GIVEN** la fila `PRE-T0` de u1 con `codigo = 'BC-T000'`, `vehiculo_id = 'B-002'`, `estacion_origen_id = 'ST-01'`, `estacion_destino_id = 'ST-05'`, `inicio = '2026-12-01T06:00:00.000Z'`, `fin = '2026-12-01T06:30:00.000Z'`, `minutos = 30`, `estado = 'FINALIZADO'`, y la fila PRE-T1 de CA5a (EN_CURSO, u1)
- **WHEN** u1 hace `GET /api/prestamos/en-curso`
- **THEN** la respuesta es 200 con `prestamo.id = "PRE-T1"` y `prestamo.estado = "EN_CURSO"`; y, tras hacer `UPDATE prestamo SET estado = 'FINALIZADO', fin = '2026-12-01T08:50:00.000Z', minutos = 40 WHERE id = 'PRE-T1'`, la misma petición responde 200 con `{ "prestamo": null }`

#### Scenario: [US-11] CA5d cabecera ausente o usuario desconocido

- **GIVEN** la fila PRE-T1 de CA5a (EN_CURSO, u1)
- **WHEN** se hace `GET /api/prestamos/en-curso` sin cabecera `X-Usuario-Id`, y después con `X-Usuario-Id: u99`
- **THEN** ambas respuestas son 422 con `{ "code": "VALIDATION_ERROR" }` y `message` no vacío; y, como control, con `X-Usuario-Id: u1` responde 200 con `prestamo.id = "PRE-T1"`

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
