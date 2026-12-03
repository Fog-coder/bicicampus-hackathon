## ADDED Requirements

### Requirement: Crear el préstamo al desbloquear

Convenciones de la capacidad (origen: épica E2, historia [US-7], issue #44; heredadas de `reserva-vehiculo`): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el reloj está en martes 1-dic-2026 09:10 y el estado es el de `seed(db)` de E1; el usuario actúa con la cabecera `X-Usuario-Id`; todo error de negocio responde HTTP 409 con `{ "code", "message" }` y `message` es un texto no vacío.

El sistema MUST, ante `POST /api/vehiculos/:id/desbloquear` con todas las reglas cumplidas, responder 201 con el Prestamo `{ id, codigo, vehiculoId, usuarioId, estacionOrigenId, estacionDestinoId, inicio, fin, minutos, estado, excedido }`, guardarlo con `estado = EN_CURSO`, `inicio = now`, `estacionOrigenId` = estación donde estaba el vehículo, `estacionDestinoId = null`, `fin = null`, `minutos = null` y `excedido = false`, y pasar el vehículo a `EN_USO` sin estación (`estacion_id = NULL`, E1). Si el vehículo estaba `DISPONIBLE`, el desbloqueo es directo; si estaba `RESERVADO` por el mismo usuario con una Reserva `ACTIVA` vigente, la Reserva pasa a `CONSUMIDA`. (Origen: E2 R2, "Al desbloquear con éxito…", diccionario `Prestamo`, E1 `estacionId`, [US-7])

#### Scenario: [US-7] CA1 desbloqueo directo desde DISPONIBLE

- **GIVEN** el reloj a las 09:10, B-001 DISPONIBLE en "ST-01" y u1 sin reserva ni préstamo (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-001/desbloquear`
- **THEN** la respuesta es 201 con `id` (texto no vacío), `codigo` que cumple `^BC-[A-Z0-9]{4}$`, `vehiculoId = "B-001"`, `usuarioId = "u1"`, `estacionOrigenId = "ST-01"`, `estacionDestinoId = null`, `inicio` = instante 09:10 (Madrid), `fin = null`, `minutos = null`, `estado = "EN_CURSO"` y `excedido = false`; la tabla `prestamo` contiene exactamente esa fila (con el mismo `codigo`) y B-001 tiene `estado = "EN_USO"` y `estacion_id = NULL` en la tabla `vehiculo`

#### Scenario: [US-7] CA2 desbloquear la propia reserva

- **GIVEN** el reloj a las 09:15, u1 con una Reserva ACTIVA `RES-T1` sobre P-002 (`expira_en` 09:20) y P-002 RESERVADO (filas extra del design)
- **WHEN** u1 hace `POST /api/vehiculos/P-002/desbloquear`
- **THEN** la respuesta es 201 con `vehiculoId = "P-002"`, `usuarioId = "u1"`, `estacionOrigenId = "ST-01"` y `estado = "EN_CURSO"`; la tabla `prestamo` contiene esa fila; P-002 tiene `estado = "EN_USO"` y `estacion_id = NULL`; y la Reserva `RES-T1` tiene `estado = "CONSUMIDA"`

### Requirement: Horario de servicio (R1)

El sistema MUST rechazar con `FUERA_DE_SERVICIO` los desbloqueos hechos fuera del horario [07:00, 22:00) en hora de Madrid, con el mismo criterio que la reserva (reutiliza `dentroDeHorario`; sus límites 06:59, 07:00 y 22:00 ya los verifica [US-6] CA3, CA4 y CA15). (Origen: E2 R1, [US-7])

#### Scenario: [US-7] CA6 fuera del horario de servicio

- **GIVEN** el reloj a las 22:05 y B-003 DISPONIBLE (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-003/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "FUERA_DE_SERVICIO" }`

### Requirement: Vehículo desbloqueable (R2)

El sistema MUST rechazar con `VEHICULO_NO_DISPONIBLE` el desbloqueo de un vehículo que no esté `DISPONIBLE` y que tampoco esté `RESERVADO` con una Reserva `ACTIVA` del mismo usuario (en esta historia: `RESERVADO` por otra persona, `AVERIADO` y `EN_USO`). (Origen: E2 R2, [US-7])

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

### Requirement: Usuario bloqueado (R3)

El sistema MUST rechazar con `USUARIO_BLOQUEADO` al usuario bloqueado por excesos de uso, con el mismo cálculo que la reserva (`estaBloqueado` sobre la tabla `prestamo`, E3 R5). (Origen: E2 R3, E3 R5, [US-7])

#### Scenario: [US-7] CA7 usuario bloqueado

- **GIVEN** u3 con dos préstamos FINALIZADO excedido cuyos `fin` son 25-nov-2026 10:00 y 30-nov-2026 10:00 (fila BLOQ del design) y B-002 DISPONIBLE
- **WHEN** u3 hace `POST /api/vehiculos/B-002/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "USUARIO_BLOQUEADO" }`; y, como control, `POST /api/vehiculos/B-002/desbloquear` hecho después por u2 (sin excesos) responde 201

### Requirement: Una sola reserva o préstamo (R4)

El sistema MUST rechazar con `PRESTAMO_ACTIVO` el desbloqueo de un usuario que tiene un Préstamo `EN_CURSO` o una Reserva `ACTIVA` sobre un vehículo distinto del que desbloquea. La Reserva `ACTIVA` del propio usuario sobre el vehículo que desbloquea no cuenta (es la que se consume). (Origen: E2 R4, [US-7])

#### Scenario: [US-7] CA8 ya tiene un préstamo en curso

- **GIVEN** u1 con un Préstamo EN_CURSO sobre B-001 y B-001 EN_USO (filas extra del design) y B-002 DISPONIBLE
- **WHEN** u1 hace `POST /api/vehiculos/B-002/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "PRESTAMO_ACTIVO" }`

#### Scenario: [US-7] CA9 ya tiene otra reserva activa

- **GIVEN** u1 con una Reserva ACTIVA sobre P-002 y P-002 RESERVADO (filas extra del design) y B-002 DISPONIBLE
- **WHEN** u1 hace `POST /api/vehiculos/B-002/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "PRESTAMO_ACTIVO" }`; y, como control, la Reserva de u1 sobre P-002 sigue `ACTIVA` y B-002 sigue `DISPONIBLE`

### Requirement: Batería mínima de los patinetes (R5)

El sistema MUST rechazar con `BATERIA_INSUFICIENTE` el desbloqueo de un patinete con batería menor que 20 % y aceptarlo con 20 % o más. (Origen: E2 R5, [US-7])

#### Scenario: [US-7] CA10 patinete con batería insuficiente

- **GIVEN** P-018 DISPONIBLE con batería 19 % (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/P-018/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "BATERIA_INSUFICIENTE" }`

#### Scenario: [US-7] CA11 patinete con batería en el límite

- **GIVEN** P-017 DISPONIBLE con batería 20 % (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/P-017/desbloquear`
- **THEN** la respuesta es 201 con `vehiculoId = "P-017"` y `estado = "EN_CURSO"`

### Requirement: Reserva caducada (R6)

El sistema MUST rechazar con `RESERVA_CADUCADA` el desbloqueo en dos casos (R6):

1. **Reserva `ACTIVA` vencida**: el vehículo está `RESERVADO` por el mismo usuario y `now` es igual o posterior a la `expiraEn` de su Reserva `ACTIVA`, aunque el mantenimiento (US-8) no haya corrido. El desbloqueo rechazado no modifica nada: la Reserva sigue `ACTIVA`, el vehículo sigue `RESERVADO` y no se crea ningún Prestamo. Con `now` anterior a `expiraEn` la reserva es vigente.
2. **Última reserva del vehículo `CADUCADA` del mismo usuario**: tras el mantenimiento el vehículo está `DISPONIBLE` y la última Reserva del vehículo (por `creada_en`, de cualquier usuario) es una Reserva `CADUCADA` del usuario que desbloquea. El desbloqueo rechazado no modifica nada. Esta regla deja de aplicarse (el desbloqueo sigue con normalidad y responde 201 si R1 a R5 se cumplen) en cualquiera de estos tres casos: otra persona reserva el vehículo; el mismo usuario vuelve a reservarlo (su nueva Reserva pasa a ser la última); o existe algún Prestamo del vehículo (de cualquier usuario y estado) con `inicio` mayor o igual que la `expiraEn` de esa Reserva `CADUCADA`. Mientras otra persona tiene el vehículo `RESERVADO`, el usuario recibe `VEHICULO_NO_DISPONIBLE` (R2).

La caducidad efectiva (Reserva `CADUCADA`, vehículo `DISPONIBLE`) la hace solo el mantenimiento. R6 se evalúa después de R1 a R5, así que en el caso 2 las reglas R1 a R5 se cumplen (vehículo `DISPONIBLE`). (Origen: E2 R6 y tabla de ejemplos de E2 «tras el mantenimiento de las 09:21 … `RESERVA_CADUCADA`», decisión del DEV, [US-7])

#### Scenario: [US-7] CA12 reserva vencida sin que haya corrido el mantenimiento

- **GIVEN** el reloj a las 09:21, u1 con una Reserva ACTIVA `RES-T1` sobre P-002 (`expira_en` 09:20) y P-002 RESERVADO (filas extra del design)
- **WHEN** u1 hace `POST /api/vehiculos/P-002/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "RESERVA_CADUCADA" }`; la Reserva `RES-T1` sigue `ACTIVA`, P-002 sigue `RESERVADO` y la tabla `prestamo` no tiene filas

#### Scenario: [US-7] CA15 desbloquear tras el mantenimiento

- **GIVEN** el reloj a las 09:21, u1 con una Reserva `RES-T1` sobre P-002 en estado `CADUCADA` y P-002 `DISPONIBLE` (fila RESC del design)
- **WHEN** u1 hace `POST /api/vehiculos/P-002/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "RESERVA_CADUCADA" }`; la Reserva `RES-T1` sigue `CADUCADA`, P-002 sigue `DISPONIBLE` y la tabla `prestamo` no tiene filas

#### Scenario: [US-7] CA16 control: otra persona reserva tras la caducidad

- **GIVEN** el reloj a las 09:23, la Reserva `RES-T1` de u1 sobre P-002 `CADUCADA` (fila RESC del design) y una Reserva `RES-T2` de u2 sobre P-002 `ACTIVA` con P-002 `RESERVADO` (fila RES2 del design)
- **WHEN** u1 hace `POST /api/vehiculos/P-002/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "VEHICULO_NO_DISPONIBLE" }` (no `RESERVA_CADUCADA`); y, como control, `POST /api/vehiculos/P-002/desbloquear` hecho después por u2 responde 201 con `usuarioId = "u2"` y `RES-T2` queda `CONSUMIDA`

#### Scenario: [US-7] CA17 control: otra persona usó el vehículo tras la caducidad

- **GIVEN** el reloj a las 09:25, la Reserva `RES-T1` de u1 sobre P-002 `CADUCADA` (fila RESC del design), P-002 `DISPONIBLE` y un Prestamo `PRE-T2` de u2 sobre P-002 `FINALIZADO` con `inicio` 09:21 (>= `expira_en` 09:20) (fila USO2 del design)
- **WHEN** u1 hace `POST /api/vehiculos/P-002/desbloquear`
- **THEN** la respuesta es 201 con `vehiculoId = "P-002"`, `usuarioId = "u1"` y `estado = "EN_CURSO"` (no `RESERVA_CADUCADA`); la tabla `prestamo` tiene 2 filas (`PRE-T2` y la nueva de u1) y la Reserva `RES-T1` sigue `CADUCADA`

#### Scenario: [US-7] CA12b límite de caducidad en la función pura

- **GIVEN** una reserva propia con `expiraEn` `2026-12-01T08:20:00Z` sobre un vehículo RESERVADO y el resto de reglas cumplidas
- **WHEN** se llama a `validarDesbloqueo` con `now` `2026-12-01T08:19:59.999Z` y después con `now` `2026-12-01T08:20:00.000Z`
- **THEN** la primera devuelve `null` y la segunda devuelve `"RESERVA_CADUCADA"`

### Requirement: Orden de validación

El sistema MUST evaluar las reglas en el orden R1, R2, R3, R4, R5, R6 y devolver el `code` de la primera que falla. (Origen: E2 "Si fallan varias reglas…", [US-7])

#### Scenario: [US-7] CA13 R1 antes que R4 y R5

- **GIVEN** el reloj a las 22:05, u1 con un Préstamo EN_CURSO sobre B-001 (fila PRE del design) y P-018 DISPONIBLE con batería 19 % (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/P-018/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "FUERA_DE_SERVICIO" }`

### Requirement: Código de préstamo único

El sistema MUST asignar a cada Prestamo un `codigo` con la forma `BC-` seguido de 4 caracteres del alfabeto `A-Z0-9`, distinto del de todos los Prestamos existentes: se genera al azar y, si ya existe, se vuelve a generar (hasta 10 intentos en total). (Origen: E2 diccionario `Prestamo`, [US-7])

#### Scenario: [US-7] CA14 dos desbloqueos de usuarios distintos dan códigos distintos

- **GIVEN** el reloj a las 09:10, B-001 y B-002 DISPONIBLES y u1 y u2 sin reserva ni préstamo (semilla)
- **WHEN** u1 hace `POST /api/vehiculos/B-001/desbloquear` y después u2 hace `POST /api/vehiculos/B-002/desbloquear`
- **THEN** ambas respuestas son 201, cada `codigo` cumple `^BC-[A-Z0-9]{4}$` y los dos códigos son distintos; la tabla `prestamo` contiene 2 filas con esos códigos

#### Scenario: [US-7] CA14b reintento ante colisión en la función pura

- **GIVEN** `generarCodigoPrestamo` con `existe = (c) => c === 'BC-AAAA'` y un `aleatorio(36)` que devuelve 0, 0, 0, 0, 0, 0, 0, 1
- **WHEN** se llama a `generarCodigoPrestamo(existe, aleatorio)`
- **THEN** devuelve `"BC-AAAB"` (el primer candidato `BC-AAAA` existe y se descarta); y, como control, con `existe = () => false` y `aleatorio` que devuelve 26, 27, 28, 29 devuelve `"BC-0123"`

## Fuera de alcance de esta historia

- Agotar los 10 intentos de código (36^4 = 1 679 616 combinaciones): no hay `code` en la épica; la función lanza un `Error` y la API responde 500. Sin escenario.
- Cabecera `X-Usuario-Id` ausente o usuario desconocido (422 `VALIDATION_ERROR`) y vehículo inexistente (404 `NOT_FOUND`): mismo comportamiento que `reserva-vehiculo` (decisión de US-6), sin CA en esta historia.
- Desbloquear un vehículo cuya estación esté inactiva (ST-09) y el desbloqueo por QR o Bluetooth (E2 "Fuera de alcance").
- Caducidad efectiva de reservas (mantenimiento): US-8.
- Otras salidas de `RESERVA_CADUCADA` a 201 distintas de las tres del R6 caso 2 (p. ej. un plazo fijo desde `expiraEn`): la épica no las define; el DEV eligió la opción (b) acotada (CA15, CA16, CA17).
