# devolucion-vehiculo Specification

## Purpose

TBD - created by archiving change us-9-devolver-vehiculo. Update Purpose after archive.

## Requirements

### Requirement: Finalizar el préstamo al devolver (R10)

Convenciones de la capacidad (origen: épica E2, historia [US-9], issue #46; heredadas de `desbloqueo-vehiculo`): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el reloj está en martes 1-dic-2026 09:50 y el estado es el de `seed(db)` de E1 más el préstamo PRE del design; el usuario actúa con la cabecera `X-Usuario-Id`; todo error de negocio responde HTTP 409 con `{ "code", "message" }` y `message` es un texto no vacío.

El sistema DEBE, ante `POST /api/prestamos/:id/devolver` con `{ "estacionId" }` de una estación activa con al menos un dock libre y hecho por el titular, responder 200 con el Prestamo `{ id, codigo, vehiculoId, usuarioId, estacionOrigenId, estacionDestinoId, inicio, fin, minutos, estado, excedido }`, guardarlo con `estado = FINALIZADO`, `fin = now`, `estacionDestinoId = estacionId` y `minutos` = duración `fin - inicio` en minutos redondeada hacia arriba, y pasar el vehículo a `DISPONIBLE` con `estacion_id = estacionId`. (Origen: E2 R10, diccionario `Prestamo`, [US-9])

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

El sistema MUST evaluar la entrada y después las reglas en el orden R7, R8, R9 y devolver el `code` de la primera que falla. (Origen: E2 "Si fallan varias reglas…" y orden de la tabla, [US-9])

#### Scenario: [US-9] CA7 R7 antes que R8

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1 y "ST-09" con `activa = 0` (semilla)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-09" }`
- **THEN** la respuesta es 409 con `{ "code": "NO_ES_TITULAR" }` (no `ESTACION_NO_OPERATIVA`)

### Requirement: Entrada inválida

El sistema MUST rechazar con HTTP 422 y `code = VALIDATION_ERROR` una petición sin `estacionId`, sin modificar nada. (Origen: decisión de equipo, la épica no define código, [US-9])

#### Scenario: [US-9] CA10 sin estacionId

- **GIVEN** el préstamo PRE-T1 EN_CURSO de u1
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con cuerpo `{}`
- **THEN** la respuesta es 422 con `{ "code": "VALIDATION_ERROR" }` y `message` no vacío; el préstamo PRE-T1 sigue `EN_CURSO`; y, como control, `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` hecho después por u1 responde 200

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
