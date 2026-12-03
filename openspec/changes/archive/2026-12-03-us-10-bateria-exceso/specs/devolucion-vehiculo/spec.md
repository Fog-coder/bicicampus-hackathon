## ADDED Requirements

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
