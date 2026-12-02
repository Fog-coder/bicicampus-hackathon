# api-base Specification

## Purpose

Define el contrato común de la API de BiciCampus: cómo se comprueba que está viva y cómo responde a los errores de negocio. Todas las historias lo heredan.

## Requirements

### Requirement: Endpoint de salud
La API SHALL responder `GET /api/health` con HTTP 200 y el cuerpo `{ "status": "ok" }`, sin depender de datos de negocio.

#### Scenario: La API está viva
- **WHEN** un cliente hace `GET /api/health`
- **THEN** recibe HTTP 200 con el cuerpo `{ "status": "ok" }`

### Requirement: Formato de los errores de negocio
Cuando una regla de negocio rechaza una operación, la API MUST responder con HTTP 409 (conflicto con el estado actual) o 422 (entrada válida en forma pero no aceptable) y el cuerpo `{ "code", "message" }`. `code` es exactamente el código que define la épica.

#### Scenario: Conflicto con el estado
- **WHEN** una operación choca con el estado actual y la regla define el código `ALGO`
- **THEN** la API responde HTTP 409 con `{ "code": "ALGO", "message": <texto legible> }`

#### Scenario: Entrada no aceptable
- **WHEN** una regla de negocio rechaza la entrada con un código de la épica
- **THEN** la API responde HTTP 422 con `{ "code": <ese código>, "message": <texto legible> }`

### Requirement: Rutas bajo /api
Todos los endpoints de la API SHALL colgar del prefijo `/api`, para que la web los alcance mediante el proxy de desarrollo.

#### Scenario: Endpoint fuera del prefijo
- **WHEN** un cliente pide una ruta que no existe bajo `/api`
- **THEN** la API responde HTTP 404
