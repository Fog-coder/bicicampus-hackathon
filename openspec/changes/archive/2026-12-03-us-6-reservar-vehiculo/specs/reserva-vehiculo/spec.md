## ADDED Requirements

### Requirement: Crear la reserva

Convenciones de la capacidad (origen: épica E2, historia [US-6], issue #43): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el reloj está en martes 1-dic-2026 09:10 y el estado es el de `seed(db)` de E1; el usuario actúa con la cabecera `X-Usuario-Id`; todo error de negocio responde HTTP 409 con `{ "code", "message" }` y `message` es un texto no vacío.

El sistema MUST, ante `POST /api/vehiculos/:id/reservar` con todas las reglas cumplidas, responder 201 con la Reserva `{ id, vehiculoId, usuarioId, creadaEn, expiraEn, estado }`, guardarla con `estado = ACTIVA`, `creadaEn = now` y `expiraEn = creadaEn + 10 minutos`, y pasar el vehículo a `RESERVADO`. (Origen: E2 R6 y diccionario `Reserva`, [US-6])

#### Scenario: [US-6] CA1 reserva correcta de un patinete

- **GIVEN** el reloj a las 09:10, u1 sin reserva ni préstamo (semilla) y P-002 DISPONIBLE con batería 96 %
- **WHEN** u1 hace `POST /api/vehiculos/P-002/reservar`
- **THEN** la respuesta es 201 con `id` (texto no vacío), `vehiculoId = "P-002"`, `usuarioId = "u1"`, `estado = "ACTIVA"`, `creadaEn` = instante 09:10 y `expiraEn` = instante 09:20 (Madrid), la tabla `reserva` contiene exactamente esa fila y P-002 tiene `estado = "RESERVADO"` en la tabla `vehiculo`

### Requirement: Horario de servicio (R1)

El sistema MUST rechazar con `FUERA_DE_SERVICIO` las reservas hechas fuera del horario de servicio, y aceptarlas desde las 07:00 incluida hasta las 22:00 excluida (horario [07:00, 22:00)). En los escenarios: 06:59, 22:00 y 22:05 se rechazan; 07:00 se acepta. (Origen: E2 R1, [US-6])

#### Scenario: [US-6] CA2 fuera del horario de servicio

- **GIVEN** el reloj a las 22:05 y B-003 DISPONIBLE (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-003/reservar`
- **THEN** la respuesta es 409 con `{ "code": "FUERA_DE_SERVICIO" }`

#### Scenario: [US-6] CA3 antes de abrir el servicio

- **GIVEN** el reloj a las 06:59 y B-003 DISPONIBLE (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-003/reservar`
- **THEN** la respuesta es 409 con `{ "code": "FUERA_DE_SERVICIO" }`

#### Scenario: [US-6] CA4 límite de apertura del servicio

- **GIVEN** el reloj a las 07:00 y B-003 DISPONIBLE (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-003/reservar`
- **THEN** la respuesta es 201 con `vehiculoId = "B-003"`

#### Scenario: [US-6] CA15 límite de cierre del servicio

- **GIVEN** el reloj a las 22:00 y B-003 DISPONIBLE (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-003/reservar`
- **THEN** la respuesta es 409 con `{ "code": "FUERA_DE_SERVICIO" }`

### Requirement: Vehículo disponible (R2)

El sistema MUST rechazar con `VEHICULO_NO_DISPONIBLE` la reserva de un vehículo cuyo estado no sea `DISPONIBLE` (en esta historia: `AVERIADO` y `RESERVADO` por otra persona). (Origen: E2 R2, [US-6])

#### Scenario: [US-6] CA5 vehículo averiado

- **GIVEN** B-060 en estado AVERIADO (semilla)
- **WHEN** u2 hace `POST /api/vehiculos/B-060/reservar`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

#### Scenario: [US-6] CA6 vehículo ya reservado por otra persona

- **GIVEN** u1 con una Reserva ACTIVA sobre P-003 y P-003 en estado RESERVADO (filas extra del design)
- **WHEN** u2 hace `POST /api/vehiculos/P-003/reservar`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

### Requirement: Usuario bloqueado (R3)

El sistema MUST rechazar con `USUARIO_BLOQUEADO` al usuario bloqueado por excesos de uso. Un usuario está bloqueado en `now` cuando tiene dos préstamos `FINALIZADO` con `excedido = true` cuyos `fin` distan como máximo 30 días entre sí y el `fin` del segundo es anterior a `now` en menos de 7 días (E3 R5). El bloqueo se calcula desde la tabla `prestamo`; no se guarda como estado. (Origen: E2 R3, E3 R5, [US-6])

#### Scenario: [US-6] CA7 usuario bloqueado

- **GIVEN** u3 con dos préstamos FINALIZADO excedido cuyos `fin` son 25-nov-2026 10:00 y 30-nov-2026 10:00 (filas extra del design) y B-002 DISPONIBLE
- **WHEN** u3 hace `POST /api/vehiculos/B-002/reservar`
- **THEN** la respuesta es 409 con `{ "code": "USUARIO_BLOQUEADO" }`; y, como control, `POST /api/vehiculos/B-002/reservar` hecho después por u2 (sin excesos) responde 201

### Requirement: Una sola reserva o préstamo (R4)

El sistema MUST rechazar con `PRESTAMO_ACTIVO` la reserva de un usuario que ya tiene una Reserva `ACTIVA` o un Préstamo `EN_CURSO`. (Origen: E2 R4, [US-6])

#### Scenario: [US-6] CA8 ya tiene un préstamo en curso

- **GIVEN** u1 con un Préstamo EN_CURSO sobre B-001 y B-001 en estado EN_USO (filas extra del design) y B-002 DISPONIBLE
- **WHEN** u1 hace `POST /api/vehiculos/B-002/reservar`
- **THEN** la respuesta es 409 con `{ "code": "PRESTAMO_ACTIVO" }`

#### Scenario: [US-6] CA9 ya tiene una reserva activa

- **GIVEN** u1 con una Reserva ACTIVA sobre P-002 y P-002 en estado RESERVADO (filas extra del design) y B-002 DISPONIBLE
- **WHEN** u1 hace `POST /api/vehiculos/B-002/reservar`
- **THEN** la respuesta es 409 con `{ "code": "PRESTAMO_ACTIVO" }`

### Requirement: Batería mínima de los patinetes (R5)

El sistema MUST rechazar con `BATERIA_INSUFICIENTE` la reserva de un patinete con batería menor que 20 %, aceptarla con batería de 20 % o más, y no exigir batería a las bicis (`bateria = null`). (Origen: E2 R5, [US-6])

#### Scenario: [US-6] CA10 patinete con batería insuficiente

- **GIVEN** P-018 DISPONIBLE con batería 19 % (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/P-018/reservar`
- **THEN** la respuesta es 409 con `{ "code": "BATERIA_INSUFICIENTE" }`

#### Scenario: [US-6] CA11 patinete con batería en el límite

- **GIVEN** P-017 DISPONIBLE con batería 20 % (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/P-017/reservar`
- **THEN** la respuesta es 201 con `vehiculoId = "P-017"`

#### Scenario: [US-6] CA12 la bici no tiene requisito de batería

- **GIVEN** B-001 DISPONIBLE con `bateria = null` (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-001/reservar`
- **THEN** la respuesta es 201 con `vehiculoId = "B-001"`

### Requirement: Orden de validación

El sistema MUST evaluar las reglas en el orden R1, R2, R3, R4, R5 y devolver el `code` de la primera que falla. (Origen: E2 "Si fallan varias reglas…", [US-6])

#### Scenario: [US-6] CA13 R1 antes que R2 y R4

- **GIVEN** el reloj a las 22:05, B-060 AVERIADO (semilla) y u1 con un Préstamo EN_CURSO sobre B-001 (filas extra del design)
- **WHEN** u1 hace `POST /api/vehiculos/B-060/reservar`
- **THEN** la respuesta es 409 con `{ "code": "FUERA_DE_SERVICIO" }`

#### Scenario: [US-6] CA14 R2 antes que R3, R4 y R5

- **GIVEN** u3 bloqueado (filas del CA7) con un Préstamo EN_CURSO sobre B-001, y P-018 (batería 19 %) con una Reserva ACTIVA de u2 y estado RESERVADO (filas extra del design)
- **WHEN** u3 hace `POST /api/vehiculos/P-018/reservar`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

## Decisiones de modelado (resumen; detalle en `design.md`)

- Usuario bloqueado (R3, depende de E3): sin estado guardado ni campo en `usuario`; se deriva de los préstamos `excedido` (E3 R5). Los tests lo simulan insertando dos filas en `prestamo` (CA7, CA14). Cuando E3 implemente su cálculo completo, reutilizará la misma función pura.
- Modelo `Reserva` / `Prestamo`: tablas `reserva` y `prestamo` con los campos del diccionario de E2 (ver `design.md`), compartidas por US-6 a US-10. E3 añadirá `importe_cent`, `recargo_cent` y `bono_aplicado` a `prestamo`.

## Fuera de alcance de esta historia

- Comportamiento ante vehículo inexistente, cabecera `X-Usuario-Id` ausente o usuario inexistente (la épica no define código ni estado).
- Cuándo caduca una reserva (US-8) y desbloqueo (US-7): US-6 mira el `estado` de las filas, no `expiraEn`.
- Límites exactos del bloqueo (7 días justos, 30 días justos) y préstamos EN_CURSO con `excedido` para el bloqueo: los fija E3.
- Que un rechazo no cree filas ni cambie el vehículo (ningún CA lo pide).
