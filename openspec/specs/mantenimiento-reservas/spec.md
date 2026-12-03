# mantenimiento-reservas Specification

## Purpose

TBD - created by archiving change us-8-caducar-reservas. Update Purpose after archive.

## Requirements

### Requirement: Caducar las reservas vencidas

Convenciones de la capacidad (origen: épica E2, historia [US-8], issue #45): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el estado es el de `seed(db)` de E1; el usuario actúa con la cabecera `X-Usuario-Id`; todo error de negocio responde HTTP 409 con `{ "code", "message" }`.

El sistema MUST, ante `POST /api/mantenimiento/ejecutar` (sin cuerpo y sin cabecera `X-Usuario-Id`), pasar a `CADUCADA` toda Reserva `ACTIVA` con `now >= expiraEn`, pasar a `DISPONIBLE` el vehículo de cada una de ellas (sin cambiar su estación) y responder 200 con `{ "reservasCaducadas": [<id de cada reserva caducada>] }`. El criterio de vencimiento es el mismo que usa el desbloqueo (`now >= expiraEn`, intervalo semiabierto), y se expresa en la función pura `reservasACaducar`. (Origen: E2 R6 y ejemplo «Caduca», E2 R12 «con el reloj inyectable (endpoint o tarea), sin cron externo», [US-8])

#### Scenario: [US-8] CA1 la reserva caducada libera el vehículo

- **GIVEN** el reloj a las 09:21, u1 con una Reserva ACTIVA `RES-T1` sobre P-002 (`creada_en` 09:10, `expira_en` 09:20) y P-002 RESERVADO en `ST-01` (fila RES del design)
- **WHEN** se hace `POST /api/mantenimiento/ejecutar` sin cabecera `X-Usuario-Id`
- **THEN** la respuesta es 200 con `{ "reservasCaducadas": ["RES-T1"] }`; la Reserva `RES-T1` tiene `estado = "CADUCADA"`; y P-002 tiene `estado = "DISPONIBLE"` y `estacion_id = "ST-01"` en la tabla `vehiculo`

#### Scenario: [US-8] CA1b límite de vencimiento en la función pura

- **GIVEN** las reservas `[{ id: 'RES-A', estado: 'ACTIVA', expiraEn: 2026-12-01T08:20:00.000Z }, { id: 'RES-B', estado: 'ACTIVA', expiraEn: 2026-12-01T08:20:00.001Z }]`
- **WHEN** se llama a `reservasACaducar(reservas, now)` con `now` `2026-12-01T08:19:59.999Z` y después con `2026-12-01T08:20:00.000Z`
- **THEN** la primera devuelve `[]` y la segunda devuelve `['RES-A']` (`RES-B` aún no vence)

### Requirement: No tocar reservas vigentes ni consumidas

El sistema MUST dejar sin cambios, al ejecutar el mantenimiento, las Reservas `ACTIVA` con `now < expiraEn` y las Reservas `CONSUMIDA`, así como el estado de sus vehículos, y responder 200 con `{ "reservasCaducadas": [] }` si no hay nada que caducar. (Origen: E2 R6, máquina de estados, [US-8])

#### Scenario: [US-8] CA3 una reserva vigente no caduca

- **GIVEN** el reloj a las 09:19, u1 con una Reserva ACTIVA `RES-T1` sobre P-002 (`expira_en` 09:20) y P-002 RESERVADO (fila RES del design)
- **WHEN** se hace `POST /api/mantenimiento/ejecutar`
- **THEN** la respuesta es 200 con `{ "reservasCaducadas": [] }`; la Reserva `RES-T1` sigue `ACTIVA` y P-002 sigue `RESERVADO`

#### Scenario: [US-8] CA4 una reserva consumida no se toca

- **GIVEN** el reloj a las 09:21, la Reserva `RES-T1` de u1 sobre P-002 en estado `CONSUMIDA` (`expira_en` 09:20), un Prestamo `PRE-T1` de u1 sobre P-002 `EN_CURSO` con `inicio` 09:15 y P-002 `EN_USO` con `estacion_id = NULL` (fila CONS del design)
- **WHEN** se hace `POST /api/mantenimiento/ejecutar`
- **THEN** la respuesta es 200 con `{ "reservasCaducadas": [] }`; P-002 sigue `EN_USO` con `estacion_id = NULL` y la Reserva `RES-T1` sigue `CONSUMIDA`

### Requirement: Efecto de la caducidad sobre desbloqueo y reserva

Tras ejecutar el mantenimiento, el sistema MUST rechazar con `RESERVA_CADUCADA` (HTTP 409) el desbloqueo del titular de la reserva caducada, y MUST permitir a otra persona reservar el vehículo. Los casos límite de `RESERVA_CADUCADA` (otra persona reserva o usa el vehículo, etc.) los especifica `desbloqueo-vehiculo` ([US-7] CA15 a CA17). (Origen: E2 R6, R2, [US-8])

#### Scenario: [US-8] CA2 desbloquear tras la caducidad

- **GIVEN** el reloj a las 09:21, la Reserva `RES-T1` de u1 sobre P-002 (`expira_en` 09:20) y P-002 RESERVADO (fila RES del design), y `POST /api/mantenimiento/ejecutar` ya ejecutado con respuesta 200 y `reservasCaducadas = ["RES-T1"]`
- **WHEN** u1 hace `POST /api/vehiculos/P-002/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "RESERVA_CADUCADA" }`; y la tabla `prestamo` no tiene filas

#### Scenario: [US-8] CA5 tras caducar, otra persona puede reservar

- **GIVEN** el reloj a las 09:21, la Reserva `RES-T1` de u1 sobre P-002 (`expira_en` 09:20) y P-002 RESERVADO (fila RES del design); como control, antes del mantenimiento `POST /api/vehiculos/P-002/reservar` de u2 responde 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`; y `POST /api/mantenimiento/ejecutar` ejecutado después con respuesta 200
- **WHEN** u2 hace `POST /api/vehiculos/P-002/reservar`
- **THEN** la respuesta es 201 con `vehiculoId = "P-002"`, `usuarioId = "u2"` y `estado = "ACTIVA"`; P-002 tiene `estado = "RESERVADO"` y la Reserva `RES-T1` sigue `CADUCADA`

### Requirement: Marcar el exceso de 4 h de los préstamos en curso (R12)

Convenciones: las de la capacidad (reloj `now` inyectado, `Europe/Madrid`, sin cabecera `X-Usuario-Id`, fila PRE del design de este change).

El sistema DEBE, ante `POST /api/mantenimiento/ejecutar`, poner `excedido = true` a todo Prestamo `EN_CURSO` cuya duración `now − inicio` supere 4 h (comparación estricta: exactamente 4 h no se marca), sin cambiar su `estado`, su `fin`, ni el estado del vehículo, y dejar `excedido = false` los que no la superen. La respuesta sigue siendo 200 con `{ "reservasCaducadas": [...] }` (sin campos nuevos). El criterio se expresa en la función pura `prestamosAExceder`. (Origen: E2 R12 «el proceso de mantenimiento (R6) lo marca en cuanto lo detecta, aunque siga en curso», decisión US-8 del 2026-12-03, [US-10])

#### Scenario: [US-10] CA8 el mantenimiento marca el exceso sin esperar a la devolución

- **GIVEN** el reloj a las 13:30 (`2026-12-01T12:30:00.000Z`) y la fila PRE de u1 sobre B-001 `EN_CURSO` con `inicio` `2026-12-01T08:10:00.000Z` (4 h 20 min)
- **WHEN** se hace `POST /api/mantenimiento/ejecutar` sin cabecera `X-Usuario-Id`
- **THEN** la respuesta es 200 con `{ "reservasCaducadas": [] }`; el Prestamo PRE-T1 tiene `estado = "EN_CURSO"`, `fin = NULL` y `excedido = 1`; y B-001 sigue `EN_USO` con `estacion_id = NULL`

#### Scenario: [US-10] CA9 el mantenimiento no marca un préstamo dentro del límite

- **GIVEN** el reloj a las 13:00 (`2026-12-01T12:00:00.000Z`), la fila PRE de u1 sobre B-001 con `inicio` `2026-12-01T08:10:00.000Z` (3 h 50 min) y, como control, la fila PRE2 de u2 sobre B-002 con `inicio` `2026-12-01T04:30:00.000Z` (7 h 30 min)
- **WHEN** se hace `POST /api/mantenimiento/ejecutar`
- **THEN** la respuesta es 200; el Prestamo PRE-T1 tiene `excedido = 0` y `estado = "EN_CURSO"`; y el Prestamo PRE-T2 tiene `excedido = 1`

#### Scenario: [US-10] CA9b límite en la función pura

- **GIVEN** los préstamos `[{ id: 'P-A', estado: 'EN_CURSO', inicio: 2026-12-01T08:10:00.000Z }, { id: 'P-B', estado: 'EN_CURSO', inicio: 2026-12-01T08:09:59.999Z }, { id: 'P-C', estado: 'FINALIZADO', inicio: 2026-12-01T04:00:00.000Z }]`
- **WHEN** se llama a `prestamosAExceder(prestamos, now)` con `now` `2026-12-01T12:10:00.000Z`
- **THEN** devuelve `['P-B']` (P-A dura exactamente 4 h; P-C no está en curso)
