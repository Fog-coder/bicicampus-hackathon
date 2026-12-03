## ADDED Requirements

### Requirement: Cola de incidencias del operario filtrada por estado (R8)

Convenciones: las de la capacidad (origen: épica E4, historia [US-29], issue #78): reloj `now` inyectado (esta consulta no lo usa), horas en `Europe/Madrid`, estado de `seed(db)` salvo que un escenario añada filas, usuario por cabecera `X-Usuario-Id`, rutas bajo `/api`, todo error de negocio responde `{ "code", "message" }` con `message` texto no vacío.

El sistema MUST, ante `GET /api/incidencias?estado=<ESTADO>` de un usuario con rol `OPERARIO` y `<ESTADO>` uno de `ABIERTA`, `EN_REPARACION` o `RESUELTA`, responder 200 con un array JSON con las incidencias de la tabla `incidencia` cuyo `estado` es `<ESTADO>`, cada una con la forma Incidencia `{ id, vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn, resueltaEn }` (`creadaEn` y `resueltaEn` en ISO 8601 UTC, `resueltaEn = null` si no está resuelta). (Origen: E4 R8 y diccionario `Incidencia`, [US-29])

#### Scenario: [US-29] CA1 cola con el dato semilla

- **GIVEN** el estado semilla (la tabla `incidencia` tiene solo la fila `INC-01`)
- **WHEN** u4 hace `GET /api/incidencias?estado=ABIERTA`
- **THEN** la respuesta es 200 con un array de exactamente 1 elemento: `id = "INC-01"`, `vehiculoId = "B-060"`, `tipo = "FRENOS"`, `gravedad = "GRAVE"`, `estado = "ABIERTA"`, `usuarioId = "u2"`, `descripcion = "Freno trasero sin respuesta"`, `creadaEn = "2026-11-29T09:00:00.000Z"` y `resueltaEn = null`

#### Scenario: [US-29] CA2 la cola filtra por estado

- **GIVEN** el estado semilla más la fila extra `INC-T4` `EN_REPARACION` sobre B-004 (ver design), de modo que hay una `ABIERTA` (`INC-01`) y una `EN_REPARACION` (`INC-T4`)
- **WHEN** u4 hace `GET /api/incidencias?estado=EN_REPARACION` y, como control, `GET /api/incidencias?estado=ABIERTA`
- **THEN** la primera respuesta es 200 con un array de exactamente 1 elemento con `id = "INC-T4"`, `vehiculoId = "B-004"` y `estado = "EN_REPARACION"`; y la de control es 200 con exactamente 1 elemento con `id = "INC-01"`

### Requirement: Orden de la cola por gravedad y antigüedad (R10)

El sistema MUST ordenar el array de `GET /api/incidencias?estado=<ESTADO>` con las `GRAVE` antes que las `LEVE` y, dentro de cada gravedad, por `creadaEn` ascendente (la más antigua primero), de modo que una `LEVE` antigua va detrás de una `GRAVE` reciente. (Origen: E4 R10, [US-29])

#### Scenario: [US-29] CA3 orden por gravedad y luego antigüedad

- **GIVEN** el estado semilla (B-060 `GRAVE` `ABIERTA` del 29-nov 09:00Z) más las filas extra `INC-T1` (B-004 `LEVE` `ABIERTA` del 30-nov) e `INC-T2` (B-003 `GRAVE` `ABIERTA` del 1-dic 09:10 Madrid), ver design
- **WHEN** u4 hace `GET /api/incidencias?estado=ABIERTA`
- **THEN** la respuesta es 200 con 3 elementos cuyos `vehiculoId` en orden son `["B-060", "B-003", "B-004"]`

#### Scenario: [US-29] CA4 una leve antigua va detrás de una grave reciente

- **GIVEN** el estado semilla más las filas extra `INC-T2` (B-003 `GRAVE` `ABIERTA` del 1-dic 09:10 Madrid) e `INC-T3` (B-005 `LEVE` `ABIERTA` del 29-nov 09:00 Madrid, anterior a `INC-01`), ver design
- **WHEN** u4 hace `GET /api/incidencias?estado=ABIERTA`
- **THEN** la respuesta es 200 con 3 elementos cuyos `vehiculoId` en orden son `["B-060", "B-003", "B-005"]` (la `LEVE` B-005, la más antigua de las tres, es la última)

### Requirement: Solo el operario ve la cola (R8)

El sistema MUST rechazar con HTTP 409 y `{ code: "ROL_NO_AUTORIZADO", message }` cualquier `GET /api/incidencias` de un usuario con rol `USUARIO` o `GESTOR`, sin devolver incidencias. (Origen: E4 R8, [US-29]; el código HTTP es decisión de equipo, la épica admite 409 o 422, y 409 es el que ya usan `recogida-vehiculo` y `zonas` para este mismo código)

#### Scenario: [US-29] CA5 un USUARIO no puede ver la cola

- **GIVEN** el estado semilla (u1 es `USUARIO`)
- **WHEN** u1 hace `GET /api/incidencias`
- **THEN** la respuesta es 409 con `code` "ROL_NO_AUTORIZADO" y `message` no vacío; y, como control, u4 con la misma petición `GET /api/incidencias?estado=ABIERTA` obtiene 200

#### Scenario: [US-29] CA6 un GESTOR no puede ver la cola

- **GIVEN** el estado semilla (u5 es `GESTOR`)
- **WHEN** u5 hace `GET /api/incidencias`
- **THEN** la respuesta es 409 con `code` "ROL_NO_AUTORIZADO" y `message` no vacío

### Requirement: Estado de la cola dentro del ciclo de vida

El sistema MUST rechazar con HTTP 422 y `{ code: "VALIDATION_ERROR", message }` un `GET /api/incidencias` de un `OPERARIO` cuyo `estado` no sea uno de `ABIERTA`, `EN_REPARACION`, `RESUELTA`. (Origen: E4 R9 (estados del ciclo de vida), [US-29]; la épica no define código para la entrada inválida: decisión de equipo `VALIDATION_ERROR`)

#### Scenario: [US-29] CA7 estado fuera del ciclo de vida

- **GIVEN** el estado semilla (u4 es `OPERARIO`)
- **WHEN** u4 hace `GET /api/incidencias?estado=CERRADA`
- **THEN** la respuesta es 422 con `code` "VALIDATION_ERROR" y `message` no vacío; y, como control, `GET /api/incidencias?estado=ABIERTA` del mismo u4 responde 200
