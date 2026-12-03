## ADDED Requirements

### Requirement: Bloqueo por dos excesos en 30 días (R5)

Convenciones de la capacidad (origen: épica E3, historia [US-23], issue #64): el reloj es `now` inyectado; horas en `Europe/Madrid` (en noviembre y diciembre de 2026 es UTC+1; el 1-oct-2026 es UTC+2); las fechas de los escenarios son instantes UTC equivalentes a la hora de Madrid indicada; el instante de un exceso es el `fin` de un préstamo `FINALIZADO` con `excedido = 1` (E2 R12); el bloqueo no se guarda, se calcula a partir de esos instantes (E3 "el bloqueo se calcula a partir de los préstamos `excedido`").

El sistema MUST calcular el bloqueo con la función pura `calcularBloqueo(excesos, now)`, que devuelve `{ bloqueado, hasta }`. Un usuario con dos excesos dentro de una ventana de 30 días queda bloqueado durante 7 días contados desde el instante del segundo exceso (el más reciente de los dos): el bloqueo cubre el intervalo `[segundo exceso, segundo exceso + 7 días)` (incluye el instante inicial y excluye el final) y `hasta` es `segundo exceso + 7 días`. El orden en que se pasan los excesos no cambia el resultado. (Origen: E3 R5, ejemplo "Bloqueo", [US-23])

#### Scenario: [US-23] CA1 dos excesos en 30 días bloquean 7 días

- **GIVEN** los excesos de u3 `2026-11-02T09:00:00.000Z` y `2026-11-20T09:00:00.000Z` (2-nov y 20-nov a las 10:00 Madrid; 18 días de diferencia) y `now` = `2026-11-25T09:00:00.000Z` (25-nov 10:00 Madrid; 5 días tras el segundo exceso)
- **WHEN** se llama a `calcularBloqueo(excesos, now)`, y después otra vez con los mismos excesos en orden inverso
- **THEN** ambas llamadas devuelven `bloqueado = true` y `hasta` = `2026-11-27T09:00:00.000Z` (27-nov 10:00 Madrid, misma hora que el segundo exceso, 20-nov + 7 días)

#### Scenario: [US-23] CA1b límites del intervalo de bloqueo

- **GIVEN** los excesos `2026-11-02T09:00:00.000Z` y `2026-11-20T09:00:00.000Z`
- **WHEN** se llama a `calcularBloqueo(excesos, now)` con `now` = `2026-11-20T09:00:00.000Z` (instante del segundo exceso), con `now` = `2026-11-27T08:59:59.999Z` y con `now` = `2026-11-27T09:00:00.000Z`
- **THEN** la primera devuelve `{ bloqueado: true, hasta: 2026-11-27T09:00:00.000Z }`, la segunda devuelve `{ bloqueado: true, hasta: 2026-11-27T09:00:00.000Z }` y la tercera devuelve `{ bloqueado: false, hasta: null }`

### Requirement: Sin bloqueo con menos de dos excesos o separados más de 30 días (R5)

El sistema MUST devolver `{ bloqueado: false, hasta: null }` en `calcularBloqueo` cuando el usuario tiene un solo exceso o cuando sus dos excesos más recientes distan más de 30 días (no hay dos excesos dentro de la misma ventana de 30 días). (Origen: E3 R5, [US-23])

#### Scenario: [US-23] CA3 un solo exceso no bloquea

- **GIVEN** un único exceso de u1 `2026-11-25T09:00:00.000Z` (25-nov 10:00 Madrid) y `now` = `2026-12-01T08:10:00.000Z` (1-dic 09:10 Madrid; 5 días y 23 h 10 min después, dentro de la ventana de 30 días y de los 7 días)
- **WHEN** se llama a `calcularBloqueo([2026-11-25T09:00:00.000Z], now)`; y, como contraste, con los excesos `2026-11-25T09:00:00.000Z` y `2026-11-30T09:00:00.000Z` y el mismo `now`; y, como control de integración, u1 con la fila PRE-X1 del design hace `POST /api/vehiculos/B-001/desbloquear` con el reloj en `now`
- **THEN** la primera devuelve `{ bloqueado: false, hasta: null }`; la de contraste devuelve `{ bloqueado: true, hasta: 2026-12-07T09:00:00.000Z }` (30-nov 10:00 Madrid + 7 días = 7-dic 10:00 Madrid); y el desbloqueo de u1 responde 201 con `vehiculoId = "B-001"`, `usuarioId = "u1"` y `estado = "EN_CURSO"`

#### Scenario: [US-23] CA4 dos excesos separados más de 30 días no bloquean

- **GIVEN** los excesos de u1 `2026-10-01T08:00:00.000Z` (1-oct 10:00 Madrid) y `2026-12-01T09:00:00.000Z` (1-dic 10:00 Madrid; 61 días y 1 h de diferencia por el cambio de hora) y `now` = `2026-12-01T10:00:00.000Z` (1-dic 11:00 Madrid; 1 h tras el segundo exceso)
- **WHEN** se llama a `calcularBloqueo(excesos, now)`; y, como contraste, con los excesos `2026-11-20T09:00:00.000Z` y `2026-12-01T09:00:00.000Z` y el mismo `now`
- **THEN** la primera devuelve `{ bloqueado: false, hasta: null }`; la de contraste (11 días de diferencia) devuelve `{ bloqueado: true, hasta: 2026-12-08T09:00:00.000Z }` (1-dic 10:00 Madrid + 7 días = 8-dic 10:00 Madrid)

### Requirement: El bloqueo impide desbloquear (E2 R3)

El sistema MUST responder `POST /api/vehiculos/:id/desbloquear` con HTTP 409 y `{ "code": "USUARIO_BLOQUEADO", "message" }` (`message` es un texto no vacío) cuando el usuario está bloqueado según `calcularBloqueo` sobre sus préstamos `FINALIZADO` con `excedido = 1`, y no modificar nada. `estaBloqueado(excesos, now)` conserva su firma y devuelve `calcularBloqueo(excesos, now).bloqueado`, de modo que reservar y desbloquear usan el mismo cálculo. (Origen: E3 R5, E2 R3, [US-23]; el orden de validación y el resto de reglas del desbloqueo están en `desbloqueo-vehiculo`)

#### Scenario: [US-23] CA2 el bloqueo impide desbloquear (regresión: no falla sin código)

Escenario de regresión aceptado por el DEV: el código actual ya responde 409 `USUARIO_BLOQUEADO` con estos datos (lo cubren también [US-7] CA7 y [US-6] CA7), así que no falla antes de implementar; protege la regla frente a la refactorización de `estaBloqueado`. CA1, CA1b, CA3 y CA4 sí fallan sin código.

- **GIVEN** el reloj en `2026-11-25T09:00:00.000Z` (25-nov 10:00 Madrid, dentro del horario de servicio), B-003 DISPONIBLE (semilla) y u3 con los préstamos FINALIZADO excedido PRE-X1 (`fin` `2026-11-02T09:00:00.000Z`) y PRE-X2 (`fin` `2026-11-20T09:00:00.000Z`) del design
- **WHEN** u3 hace `POST /api/vehiculos/B-003/desbloquear`
- **THEN** la respuesta es 409 con `{ "code": "USUARIO_BLOQUEADO" }` y un `message` no vacío; la tabla `prestamo` conserva sus 2 filas y B-003 sigue `DISPONIBLE`; y, como control, `POST /api/vehiculos/B-003/desbloquear` hecho después por u2 (sin excesos) responde 201 con `vehiculoId = "B-003"` y `usuarioId = "u2"`

## Fuera de alcance de esta historia

- El límite exacto de 30 días (excesos separados exactamente 30 días): la épica no lo fija y ningún criterio lo cubre; `estaBloqueado` actual lo trata como dentro de la ventana (`<= 30 días`) y no cambia.
- Tres o más excesos (varios pares dentro de la ventana): ningún criterio los cubre; se mantiene la evaluación existente por pares consecutivos en orden de fecha y `hasta` se toma del par activo con el segundo exceso más reciente.
- Cómo "Mi cuenta" (`GET` de la cuenta, R9) expone `bloqueo` y su fecha de fin: es de US-25, que reutilizará `calcularBloqueo`.
- Reservar con bloqueo (`USUARIO_BLOQUEADO` en `POST /api/vehiculos/:id/reservar`) ya está cubierto por [US-6] CA7.

- La vista "Mi cuenta" y el aviso de exceso en ella (CA5 de la historia, UI): se movieron a US-25 (CA9) por decisión del DEV; US-23 es solo API.
