## MODIFIED Requirements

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
