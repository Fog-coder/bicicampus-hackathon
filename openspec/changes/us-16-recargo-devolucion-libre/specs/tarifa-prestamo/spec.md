## ADDED Requirements

### Requirement: Recargo de la devolución libre (C5)

Convenciones (origen: CR1 regla C5, historia [US-16], issue #58): las de `Importe estándar del préstamo al devolver (R1)`, `Bono vigente al inicio del préstamo (R2)` y `Tope diario de tarifas (R3)`; datos de partida en el `design.md` del change. Salvo que se diga otra cosa, reloj `2026-12-01T08:50:00.000Z` (09:50 Madrid), préstamo PRE-T1 de u1 sobre P-017 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; importe sin bono ni tope 200), zonas semilla Z-01 y Z-03 `LIBRE`, Z-02 `PROHIBIDA`. El total de un viaje es `importeCent + recargoCent`.

El sistema MUST, al devolver con éxito un préstamo con `POST /api/prestamos/:id/devolver` y `{ "zonaId" }` de una zona `LIBRE` (spec `devolucion-vehiculo`), fijar `recargoCent = 100` (constante `RECARGO_LIBRE_CENT = 100`), guardarlo en `recargo_cent` de la fila `prestamo` y devolverlo en el Prestamo de la respuesta 200. Con `{ "estacionId" }` el recargo es 0. El recargo se suma al importe después de bono y tope: NO se descuenta con el bono (R2) y NO cuenta para `pagadoHoy` del tope (R3), por lo que `importeCent` se calcula exactamente como en R1-R3. Orden de validación y cálculo: primero las validaciones de `devolucion-vehiculo` en su orden (`NO_ES_TITULAR`, `DEVOLUCION_LIBRE_NO_PERMITIDA`, `ZONA_PROHIBIDA`, `DEVOLUCION_LIBRE_BLOQUEADA`, y en estación `ESTACION_NO_OPERATIVA`, `ESTACION_LLENA`); solo si todas pasan, `minutos`, bono, `importeCent` (bono, después tope) y `recargoCent`. Una devolución rechazada NO cobra recargo: la fila PRE-T1 sigue `EN_CURSO` con `recargo_cent` NULL (sin cobrar). El cálculo se expresa en la función pura `recargoDevolucionLibre(esLibre)` (`domain/tarifas.ts`). (Origen: CR1 C5, ejemplos del CR, [US-16])

#### Scenario: [US-16] CA1 recargo sin bono

- **GIVEN** la fila PRE-T1 de u1 sobre P-017 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; u1 sin bono ni pagos previos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-01" }`
- **THEN** la respuesta es 200 con `minutos = 10`, `importeCent = 200`, `recargoCent = 100` y `bonoAplicado = null` (total 300); y la fila PRE-T1 tiene `importe_cent = 200` y `recargo_cent = 100`

#### Scenario: [US-16] CA1b la función pura del recargo

- **GIVEN** la función pura `recargoDevolucionLibre`
- **WHEN** se llama con `(true)` y con `(false)`
- **THEN** devuelve 100 y 0 respectivamente

#### Scenario: [US-16] CA2 el recargo no se descuenta con el bono

- **GIVEN** la fila PRE-T1 de u2 (`BON-01` `PLUS` vigente) sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; 200 sin bono)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-03" }`
- **THEN** la respuesta es 200 con `minutos = 10`, `importeCent = 100`, `recargoCent = 100` (no 50) y `bonoAplicado = "PLUS"` (total 200); y la fila PRE-T1 tiene `importe_cent = 100` y `recargo_cent = 100`

#### Scenario: [US-16] CA3 el recargo no cuenta para el tope diario

- **GIVEN** la fila FINALIZADA PRE-T0 de u1 (`importe_cent` 500, `recargo_cent` 100, devolución libre en `Z-01`, `fin` el 1-dic-2026) y la fila PRE-T1 de u1 sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; 200 sin tope)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-01" }`
- **THEN** la respuesta es 200 con `importeCent = 100` (600 - 500; si el recargo de PRE-T0 contara saldría 0) y `recargoCent = 100`; y la fila PRE-T1 tiene `importe_cent = 100` y `recargo_cent = 100`

#### Scenario: [US-16] CA4 la devolución en estación no lleva recargo

- **GIVEN** la fila PRE-T1 de u1 sobre P-017 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos) y, como control del mismo endpoint, la fila PRE-T2 de u5 sobre P-001 con el mismo `inicio`
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` y u5 hace `POST /api/prestamos/PRE-T2/devolver` con `{ "zonaId": "Z-01" }`
- **THEN** PRE-T1 responde 200 con `importeCent = 200` y `recargoCent = 0`, y su fila tiene `recargo_cent = 0`; y el control PRE-T2 responde 200 con `importeCent = 200` y `recargoCent = 100`

#### Scenario: [US-16] CA5 una devolución rechazada no cobra recargo

- **GIVEN** la fila PRE-T1 de u1 sobre P-017 con `inicio` `2026-12-01T08:40:00.000Z`
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-02" }` y, después, con `{ "zonaId": "Z-01" }`
- **THEN** la primera respuesta es 409 con `{ "code": "ZONA_PROHIBIDA" }` y `message` no vacío, y la fila PRE-T1 sigue `EN_CURSO` con `recargo_cent` NULL e `importe_cent` NULL; y la segunda respuesta es 200 con `recargoCent = 100`

### Fuera de alcance de esta historia

- Campo `totalCent` en la respuesta: ver "Preguntas abiertas" en el resumen/`design.md` (los escenarios comprueban `importeCent` y `recargoCent`).
- Recargo por exceso de 4 h (E3 R4, [US-22], #63) y su suma con este recargo.
- Que el recargo aparezca en el préstamo EN_CURSO o en la UI ("Mi cuenta", [US-25]).
