# zonas Specification

## Purpose

TBD - created by archiving change us-12-crear-zonas. Update Purpose after archive.

## Requirements

### Requirement: Zonas sembradas

El sistema DEBE ofrecer `GET /api/zonas` y, tras `seed(db)`, listar al menos las zonas Z-01 "Explanada del Ágora" (`LIBRE`), Z-02 "Paseo peatonal del Rectorado" (`PROHIBIDA`) y Z-03 "Aparcamiento ETSID" (`LIBRE`), cada una con `{ id, nombre, tipo }`. (Origen: CR1 C1, [US-12])

#### Scenario: [US-12] CA1 datos semilla de zonas

- **Dado** el estado semilla `seed(db)`
- **Cuando** se consulta `GET /api/zonas`
- **Entonces** la respuesta es 200 con un array que contiene exactamente `{ "id": "Z-01", "nombre": "Explanada del Ágora", "tipo": "LIBRE" }`, `{ "id": "Z-02", "nombre": "Paseo peatonal del Rectorado", "tipo": "PROHIBIDA" }` y `{ "id": "Z-03", "nombre": "Aparcamiento ETSID", "tipo": "LIBRE" }`, y su longitud es 3

### Requirement: El gestor crea zonas

El sistema DEBE permitir a un usuario con rol `GESTOR` (identificado con la cabecera `X-Usuario-Id`) crear una zona con `POST /api/zonas` y cuerpo `{ nombre, tipo }`, respondiendo 201 con `{ id, nombre, tipo }`; el `id` DEBE ser `Z-<NN>` correlativo de dos dígitos (siguiente al mayor existente); la zona creada DEBE aparecer después en `GET /api/zonas`. (Origen: CR1 C1, [US-12]; formato del id: decisión de la Puerta 2)

#### Scenario: [US-12] CA2 el gestor crea una zona

- **Dado** el estado semilla y el usuario u5 (GESTOR)
- **Cuando** u5 hace `POST /api/zonas` con `{ "nombre": "Plaza Norte", "tipo": "LIBRE" }`
- **Entonces** la respuesta es 201 con `{ "id": "Z-04", "nombre": "Plaza Norte", "tipo": "LIBRE" }`, y `GET /api/zonas` devuelve 4 zonas, la última `{ "id": "Z-04", "nombre": "Plaza Norte", "tipo": "LIBRE" }`

### Requirement: Solo el gestor crea zonas

El sistema DEBE rechazar con HTTP 409 y `{ code: "ROL_NO_AUTORIZADO", message }` la creación de una zona por un usuario cuyo rol no sea `GESTOR`, sin crear ninguna zona. (Origen: CR1 C1, [US-12])

#### Scenario: [US-12] CA3 otro rol no puede crear zonas

- **Dado** el estado semilla y el usuario u1 (USUARIO)
- **Cuando** u1 hace `POST /api/zonas` con `{ "nombre": "Plaza Norte", "tipo": "LIBRE" }`
- **Entonces** la respuesta es 409 con `code` "ROL_NO_AUTORIZADO" y `message` no vacío, y `GET /api/zonas` sigue devolviendo 3 zonas; como control, la misma petición hecha por u5 (GESTOR) responde 201

### Requirement: Tipo de zona válido

El sistema DEBE rechazar con HTTP 422 y `{ code: "VALIDATION_ERROR", message }` la creación de una zona cuyo `tipo` no sea `LIBRE` ni `PROHIBIDA`, sin crear ninguna zona. (Origen: CR1 C1, [US-12]; el CR no define código: decisión de equipo)

#### Scenario: [US-12] CA4 tipo de zona inválido

- **Dado** el estado semilla y el usuario u5 (GESTOR)
- **Cuando** u5 hace `POST /api/zonas` con `{ "nombre": "Plaza Norte", "tipo": "OTRA" }`
- **Entonces** la respuesta es 422 con `code` "VALIDATION_ERROR" y `message` no vacío, y `GET /api/zonas` sigue devolviendo 3 zonas; como control, `{ "nombre": "Plaza Norte", "tipo": "PROHIBIDA" }` hecho por u5 responde 201

### Requirement: Entrada inválida

El sistema DEBE rechazar con HTTP 422 y `{ code: "VALIDATION_ERROR", message }` un `POST /api/zonas` con `nombre` vacío, sin cabecera `X-Usuario-Id` o con un usuario inexistente, sin crear ninguna zona; el rol se comprueba antes que el cuerpo. (Criterio extra de equipo, como US-6; no está en la historia del CR)

#### Scenario: [US-12] CA5 entrada inválida

- **Dado** el estado semilla
- **Cuando** u5 hace `POST /api/zonas` con `{ "nombre": "", "tipo": "LIBRE" }`; o se hace `POST /api/zonas` con `{ "nombre": "Plaza Norte", "tipo": "LIBRE" }` sin cabecera `X-Usuario-Id`; o con `X-Usuario-Id: u99`
- **Entonces** las tres respuestas son 422 con `code` "VALIDATION_ERROR" y `message` no vacío, y `GET /api/zonas` sigue devolviendo 3 zonas; como control, la misma petición con `nombre` "Plaza Norte" hecha por u5 responde 201
