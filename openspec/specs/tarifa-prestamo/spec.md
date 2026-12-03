# tarifa-prestamo Specification

## Purpose

TBD - created by archiving change us-19-importe-prestamo. Update Purpose after archive.

## Requirements

### Requirement: Importe estándar del préstamo al devolver (R1)

Convenciones (origen: épica E3, historia [US-19], issue #60): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el reloj está en martes 1-dic-2026 09:50 (`2026-12-01T08:50:00.000Z`) y el estado es el de `seed(db)` de E1 más la fila `prestamo` PRE-T1 del design; u1 actúa con la cabecera `X-Usuario-Id`; importes en céntimos enteros; devolución en `ST-05` (activa, con docks libres).

El sistema MUST, ante `POST /api/prestamos/:id/devolver` con éxito (spec `devolucion-vehiculo`), calcular `minutos` como en esa spec (duración `fin - inicio` redondeada hacia arriba al minuto) y después `importeCent` con la tarifa estándar sobre esos `minutos`, guardarlo en la fila `prestamo` y devolverlo en el Prestamo de la respuesta 200 junto con `recargoCent` y `bonoAplicado`. En esta historia `recargoCent` = 0 y `bonoAplicado` = `null` (bono, tope y recargo son de [US-20], [US-21] y [US-22]). La tarifa estándar es: para `BICI`, 0 céntimos si `minutos` <= 30 y, si no, 50 céntimos por cada bloque de 15 minutos o fracción de los minutos que superan 30, es decir `50 * ceil((minutos - 30) / 15)`; para `PATINETE`, `50 + 15 * minutos`. El cálculo se expresa en la función pura `calcularImporteBase(tipo, minutos)`. (Origen: E3 tabla "Tarifas", R1, [US-19])

#### Scenario: [US-19] CA1 bici dentro de los 30 minutos gratis

- **GIVEN** la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T08:20:00.000Z` (30 minutos exactos hasta el reloj)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 30`, `importeCent = 0`, `recargoCent = 0` y `bonoAplicado = null`; y la fila `prestamo` PRE-T1 tiene `importe_cent = 0`, `recargo_cent = 0` y `bono_aplicado = NULL`; y, como control del mismo endpoint, con `inicio` `2026-12-01T08:19:00.000Z` (CA2) `importeCent` es 50, no 0

#### Scenario: [US-19] CA2 primer bloque de bici

- **GIVEN** la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T08:19:00.000Z` (31 minutos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 31` e `importeCent = 50`; y la fila `prestamo` PRE-T1 tiene `importe_cent = 50`

#### Scenario: [US-19] CA3 varios bloques de bici

- **GIVEN** la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T08:04:00.000Z` (46 minutos: 16 minutos extra = 2 bloques de 15)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 46` e `importeCent = 100`; y la fila `prestamo` PRE-T1 tiene `importe_cent = 100`

#### Scenario: [US-19] CA3b límites de bloque en la función pura

- **GIVEN** la función pura `calcularImporteBase`
- **WHEN** se llama con `('BICI', 0)`, `('BICI', 30)`, `('BICI', 31)`, `('BICI', 45)`, `('BICI', 46)`, `('BICI', 60)`, `('BICI', 61)`
- **THEN** devuelve 0, 0, 50, 50, 100, 100 y 150 respectivamente

#### Scenario: [US-19] CA4 los segundos se redondean hacia arriba antes de tarificar

- **GIVEN** la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T08:19:59.000Z` (30 min 01 s hasta el reloj)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 31` e `importeCent = 50`

#### Scenario: [US-19] CA5 patinete

- **GIVEN** la fila PRE-T1 de u1 sobre el patinete P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 10`, `importeCent = 200` (50 de desbloqueo + 10 x 15), `recargoCent = 0` y `bonoAplicado = null`; y la fila `prestamo` PRE-T1 tiene `importe_cent = 200`

#### Scenario: [US-19] CA5b patinete en la función pura

- **GIVEN** la función pura `calcularImporteBase`
- **WHEN** se llama con `('PATINETE', 1)`, `('PATINETE', 10)` y `('PATINETE', 60)`
- **THEN** devuelve 65, 200 y 950 respectivamente
