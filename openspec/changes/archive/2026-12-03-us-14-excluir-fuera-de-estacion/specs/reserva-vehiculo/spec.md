## MODIFIED Requirements

### Requirement: Vehículo disponible (R2)

El sistema MUST rechazar con `VEHICULO_NO_DISPONIBLE` la reserva de un vehículo cuyo estado no sea `DISPONIBLE` (en esta historia: `AVERIADO`, `RESERVADO` por otra persona y `FUERA_DE_ESTACION`). (Origen: E2 R2, CR1 C4, [US-6], [US-14])

#### Scenario: [US-6] CA5 vehículo averiado

- **GIVEN** B-060 en estado AVERIADO (semilla)
- **WHEN** u2 hace `POST /api/vehiculos/B-060/reservar`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

#### Scenario: [US-6] CA6 vehículo ya reservado por otra persona

- **GIVEN** u1 con una Reserva ACTIVA sobre P-003 y P-003 en estado RESERVADO (filas extra del design)
- **WHEN** u2 hace `POST /api/vehiculos/P-003/reservar`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }`

#### Scenario: [US-14] CA3 un patinete fuera de estación no se puede reservar

- **GIVEN** el reloj a las 09:10 y, tras `seed(db)`, `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01' WHERE id = 'P-017'` (P-017 con batería 20 %, que de estar `DISPONIBLE` se reservaría, [US-6] CA11)
- **WHEN** u1 hace `POST /api/vehiculos/P-017/reservar`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }` y un `message` no vacío; la tabla `reserva` no tiene filas y P-017 sigue `FUERA_DE_ESTACION`
