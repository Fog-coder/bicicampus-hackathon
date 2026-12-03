## MODIFIED Requirements

### Requirement: Vehículo desbloqueable (R2)

El sistema MUST rechazar con `VEHICULO_NO_DISPONIBLE` el desbloqueo de un vehículo que no esté `DISPONIBLE` y que tampoco esté `RESERVADO` con una Reserva `ACTIVA` del mismo usuario (en esta historia: `RESERVADO` por otra persona, `AVERIADO`, `EN_USO` y `FUERA_DE_ESTACION`). (Origen: E2 R2, CR1 C4, [US-7], [US-14])

#### Scenario: [US-7] CA3 vehículo reservado por otra persona

- **GIVEN** u1 con una Reserva ACTIVA sobre P-003 y P-003 RESERVADO (filas extra del design)
- **WHEN** u2 hace `POST /api/vehiculos/P-003/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`; y, como control, la reserva de u1 sigue `ACTIVA` y P-003 sigue `RESERVADO`

#### Scenario: [US-7] CA4 vehículo averiado

- **GIVEN** B-060 en estado AVERIADO (semilla)
- **WHEN** u2 hace `POST /api/vehiculos/B-060/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

#### Scenario: [US-7] CA5 vehículo en uso

- **GIVEN** u1 con un Préstamo EN_CURSO sobre B-001 y B-001 EN_USO (filas extra del design)
- **WHEN** u2 hace `POST /api/vehiculos/B-001/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

#### Scenario: [US-14] CA4 un patinete fuera de estación no se puede desbloquear

- **GIVEN** el reloj a las 09:10 y, tras `seed(db)`, `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01' WHERE id = 'P-017'` (P-017 con batería 20 %, que de estar `DISPONIBLE` se desbloquearía, [US-7] CA11)
- **WHEN** u1 hace `POST /api/vehiculos/P-017/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }` y un `message` no vacío; la tabla `prestamo` no tiene filas y P-017 sigue `FUERA_DE_ESTACION`
