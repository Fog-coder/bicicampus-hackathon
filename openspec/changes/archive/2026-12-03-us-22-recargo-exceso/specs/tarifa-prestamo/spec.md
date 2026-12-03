## ADDED Requirements

### Requirement: Recargo por exceso de uso y total (R4)

Convenciones (origen: épica E3, historia [US-22], issue #63): las de `Importe estándar del préstamo al devolver (R1)`, `Bono vigente al inicio del préstamo (R2)` y `Tope diario de tarifas (R3)`; datos de partida en el `design.md` del change. Salvo que se diga otra cosa, reloj `2026-12-01T08:50:00.000Z` (09:50 Madrid), u1 sin bono ni pagos previos, devolución en `ST-05`. Esta historia sustituye la frase de R1 "En esta historia `recargoCent` = 0": desde aquí `recargoCent` vale 0 o 500 según este requisito.

El sistema MUST, al devolver con éxito un préstamo (`POST /api/prestamos/:id/devolver`), fijar `recargoCent` = 500 (constante `RECARGO_EXCESO_CENT = 500`, importe fijo de la tabla E3 R4: 5,00 €) cuando el préstamo queda `excedido` (`minutos > 240`, criterio de `superaLimite` en `devolucion-vehiculo`) y `recargoCent` = 0 en caso contrario. El recargo se calcula después del tope y no depende de él: `importeCent` es el de `Tope diario de tarifas (R3)` y `recargoCent` no lo reduce; el recargo no entra en `pagadoHoy`. El sistema MUST guardar `recargoCent` en `recargo_cent` de la fila `prestamo` y devolver en el Prestamo de la respuesta 200 el campo `totalCent` = `importeCent` + `recargoCent` (derivado, no se guarda). Se expresa en la función pura `calcularRecargo(excedido)` (`domain/tarifas.ts`). (Origen: E3 R4, [US-22])

#### Scenario: [US-22] CA1 recargo sobre el importe topado (R4)

- **GIVEN** la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T04:30:00.000Z` (260 minutos hasta el reloj; sin tope serían 800 = 50 x ceil(230 / 15) = 50 x 16)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 260`, `excedido = true`, `importeCent = 600`, `recargoCent = 500` y `totalCent = 1100`; y la fila `prestamo` PRE-T1 tiene `importe_cent = 600` y `recargo_cent = 500`

#### Scenario: [US-22] CA3 sin exceso no hay recargo

- **GIVEN** la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T08:04:00.000Z` (46 minutos; importe 100) y, como control del mismo endpoint, la fila PRE-T2 de u5 sobre B-002 con `inicio` `2026-12-01T04:30:00.000Z` (260 minutos, excedido)
- **WHEN** u1 devuelve PRE-T1 y u5 devuelve PRE-T2 con `POST /api/prestamos/:id/devolver` y `{ "estacionId": "ST-05" }`
- **THEN** PRE-T1 responde 200 con `minutos = 46`, `excedido = false`, `importeCent = 100`, `recargoCent = 0` y `totalCent = 100`, y su fila tiene `recargo_cent = 0`; y el control PRE-T2 responde 200 con `recargoCent = 500` y `totalCent = 1100`

#### Scenario: [US-22] CA3b el límite de 4 h no recarga y 4 h 1 min sí

- **GIVEN** la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T04:50:00.000Z` (240 minutos exactos) y la fila PRE-T2 de u5 sobre B-002 con `inicio` `2026-12-01T04:49:00.000Z` (241 minutos); ambas topan a 600 (700 y 750 sin tope)
- **WHEN** u1 devuelve PRE-T1 y u5 devuelve PRE-T2 con `POST /api/prestamos/:id/devolver` y `{ "estacionId": "ST-05" }`
- **THEN** PRE-T1 responde 200 con `minutos = 240`, `excedido = false`, `importeCent = 600`, `recargoCent = 0` y `totalCent = 600`; y PRE-T2 responde 200 con `minutos = 241`, `excedido = true`, `importeCent = 600`, `recargoCent = 500` y `totalCent = 1100`

#### Scenario: [US-22] CA3c `calcularRecargo` en la función pura

- **GIVEN** la función pura `calcularRecargo`
- **WHEN** se llama con `(true)` y `(false)`
- **THEN** devuelve 500 y 0 respectivamente

#### Scenario: [US-22] CA2 el recargo no cuenta para el tope (R4)

- **GIVEN** la fila FINALIZADA PRE-T0 de u1 (bici, `excedido = 1`, `importe_cent` 300, `recargo_cent` 500, `fin` el 1-dic-2026) y la fila PRE-T1 de u1 sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; 200 sin tope). Las tarifas de hoy suman 300 (el recargo no cuenta); si el recargo contara serían 800
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 10`, `excedido = false`, `importeCent = 200` (min(200, 600 - 300)), `recargoCent = 0` y `totalCent = 200`; y la fila PRE-T1 tiene `importe_cent = 200` y `recargo_cent = 0` (con el recargo contando para el tope saldría 0)
