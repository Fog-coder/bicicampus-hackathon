## ADDED Requirements

### Requirement: Una incidencia avanza por su ciclo de vida (R9)

Convenciones (origen: épica E4, historia [US-30], issue #79): reloj `now` inyectado en martes 1-dic-2026 09:10 (`2026-12-01T08:10:00.000Z`) salvo que un escenario lo cambie; estado de `seed(db)` (la incidencia semilla `INC-01`: B-060, u2, `FRENOS`, `GRAVE`, `ABIERTA`, "Freno trasero sin respuesta", `creada_en` `2026-11-29T09:00:00.000Z`); el usuario actúa con la cabecera `X-Usuario-Id` (u1 `USUARIO`, u4 `OPERARIO`); rutas bajo `/api`; todo error de negocio responde `{ "code", "message" }` con `message` no vacío.

El sistema MUST, ante `PATCH /api/incidencias/:id` con cuerpo `{ "estado" }` hecho por un `OPERARIO`, permitir exactamente dos transiciones: `ABIERTA` → `EN_REPARACION` y `EN_REPARACION` → `RESUELTA`. En ambas DEBE responder 200 con la Incidencia completa `{ id, vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn, resueltaEn }` con el nuevo `estado` y guardar el `estado` en la tabla `incidencia`. Al pasar a `EN_REPARACION`, `resueltaEn` es `null`; al pasar a `RESUELTA`, `resueltaEn` es `now` (ISO UTC) y se guarda en `resuelta_en`. No modifica ningún otro campo de la incidencia. (Origen: E4 R9 y diccionario `Incidencia`, [US-30])

#### Scenario: [US-30] CA1 de ABIERTA a EN_REPARACION

- **GIVEN** el estado semilla (`INC-01` `ABIERTA`) y el reloj a las 09:10
- **WHEN** u4 hace `PATCH /api/incidencias/INC-01` con `{ "estado": "EN_REPARACION" }`
- **THEN** la respuesta es 200 con `{ "id": "INC-01", "vehiculoId": "B-060", "usuarioId": "u2", "tipo": "FRENOS", "gravedad": "GRAVE", "descripcion": "Freno trasero sin respuesta", "estado": "EN_REPARACION", "creadaEn": "2026-11-29T09:00:00.000Z", "resueltaEn": null }`; y la fila `incidencia` `INC-01` tiene `estado = 'EN_REPARACION'` y `resuelta_en` NULL

#### Scenario: [US-30] CA2 de EN_REPARACION a RESUELTA

- **GIVEN** el estado semilla, el reloj a las 09:10 y `INC-01` en `EN_REPARACION` (el test hace `UPDATE incidencia SET estado = 'EN_REPARACION' WHERE id = 'INC-01'` tras `seed(db)`)
- **WHEN** u4 hace `PATCH /api/incidencias/INC-01` con `{ "estado": "RESUELTA" }`
- **THEN** la respuesta es 200 con `id = "INC-01"`, `estado = "RESUELTA"`, `resueltaEn = "2026-12-01T08:10:00.000Z"` (el instante actual, 09:10 en Madrid) y `creadaEn = "2026-11-29T09:00:00.000Z"`; y la fila `incidencia` `INC-01` tiene `estado = 'RESUELTA'` y `resuelta_en = '2026-12-01T08:10:00.000Z'`

### Requirement: No se permiten saltos ni vuelta atrás (R9)

El sistema MUST rechazar con HTTP 409 y `{ code: "TRANSICION_INVALIDA", message }` todo cambio de estado de un `OPERARIO` que no sea `ABIERTA` → `EN_REPARACION` ni `EN_REPARACION` → `RESUELTA` (salto de `ABIERTA` a `RESUELTA`, vuelta atrás a `ABIERTA`, reapertura de una `RESUELTA`, o el mismo estado), sin modificar `estado` ni `resuelta_en`. La regla se expresa en la función pura `validarCambioEstado`. (Origen: E4 R9, [US-30]; el código HTTP 409 es decisión de equipo, la épica admite 409 o 422: choca con el estado actual de la incidencia, como `INCIDENCIA_DUPLICADA` en [US-26])

#### Scenario: [US-30] CA3 no se puede saltar de ABIERTA a RESUELTA

- **GIVEN** el estado semilla (`INC-01` `ABIERTA`) y el reloj a las 09:10
- **WHEN** u4 hace `PATCH /api/incidencias/INC-01` con `{ "estado": "RESUELTA" }`
- **THEN** la respuesta es 409 con `code` "TRANSICION_INVALIDA" y `message` no vacío; y la fila `incidencia` `INC-01` sigue con `estado = 'ABIERTA'` y `resuelta_en` NULL

#### Scenario: [US-30] CA4 no se puede volver de EN_REPARACION a ABIERTA

- **GIVEN** el estado semilla, el reloj a las 09:10 y `INC-01` en `EN_REPARACION` (UPDATE de CA2)
- **WHEN** u4 hace `PATCH /api/incidencias/INC-01` con `{ "estado": "ABIERTA" }`
- **THEN** la respuesta es 409 con `code` "TRANSICION_INVALIDA" y `message` no vacío; y la fila `incidencia` `INC-01` sigue con `estado = 'EN_REPARACION'`

#### Scenario: [US-30] CA5 una incidencia resuelta no se reabre

- **GIVEN** el estado semilla, el reloj a las 09:10 y `INC-01` `RESUELTA` (el test hace `UPDATE incidencia SET estado = 'RESUELTA', resuelta_en = '2026-11-30T09:00:00.000Z' WHERE id = 'INC-01'` tras `seed(db)`)
- **WHEN** u4 hace `PATCH /api/incidencias/INC-01` con `{ "estado": "EN_REPARACION" }`
- **THEN** la respuesta es 409 con `code` "TRANSICION_INVALIDA" y `message` no vacío; y la fila `incidencia` `INC-01` sigue con `estado = 'RESUELTA'` y `resuelta_en = '2026-11-30T09:00:00.000Z'`

#### Scenario: [US-30] CA3b transiciones permitidas en la función pura

- **GIVEN** la función `validarCambioEstado({ rol, actual, destino })` con `rol = 'OPERARIO'`
- **WHEN** se llama con `(actual, destino)` igual a `('ABIERTA', 'EN_REPARACION')`, `('EN_REPARACION', 'RESUELTA')`, `('ABIERTA', 'RESUELTA')`, `('EN_REPARACION', 'ABIERTA')`, `('RESUELTA', 'EN_REPARACION')`, `('RESUELTA', 'ABIERTA')`, `('ABIERTA', 'ABIERTA')`, `('EN_REPARACION', 'EN_REPARACION')` y `('RESUELTA', 'RESUELTA')`
- **THEN** devuelve `null` en los dos primeros y `'TRANSICION_INVALIDA'` en los otros siete

### Requirement: Solo el operario cambia el estado (R8)

El sistema MUST rechazar con HTTP 409 y `{ code: "ROL_NO_AUTORIZADO", message }` el `PATCH /api/incidencias/:id` hecho por un usuario cuyo rol no sea `OPERARIO` (`USUARIO` o `GESTOR`), sin modificar la incidencia. La comprobación del rol va antes que la de la transición: un usuario sin rol de `OPERARIO` recibe `ROL_NO_AUTORIZADO` aunque la transición sea inválida. La regla se expresa en `validarCambioEstado`. (Origen: E4 R8, [US-30]; el código HTTP 409 es decisión de equipo y sigue a `zonas` y `recogida-vehiculo`)

#### Scenario: [US-30] CA6 un USUARIO no cambia el estado

- **GIVEN** el estado semilla (`INC-01` `ABIERTA`) y el reloj a las 09:10
- **WHEN** u1 (`USUARIO`) hace `PATCH /api/incidencias/INC-01` con `{ "estado": "EN_REPARACION" }`
- **THEN** la respuesta es 409 con `code` "ROL_NO_AUTORIZADO" y `message` no vacío; y la fila `incidencia` `INC-01` sigue con `estado = 'ABIERTA'`

#### Scenario: [US-30] CA6b el rol se evalúa antes que la transición en la función pura

- **GIVEN** la función `validarCambioEstado({ rol, actual, destino })`
- **WHEN** se llama con `rol = 'USUARIO'` y `('ABIERTA', 'EN_REPARACION')`, con `rol = 'GESTOR'` y `('ABIERTA', 'EN_REPARACION')`, con `rol = 'USUARIO'` y `('ABIERTA', 'RESUELTA')`, y con `rol = 'OPERARIO'` y `('ABIERTA', 'EN_REPARACION')`
- **THEN** devuelve `'ROL_NO_AUTORIZADO'`, `'ROL_NO_AUTORIZADO'`, `'ROL_NO_AUTORIZADO'` (no `'TRANSICION_INVALIDA'`) y `null` respectivamente
