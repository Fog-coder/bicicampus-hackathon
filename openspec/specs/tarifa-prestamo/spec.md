# tarifa-prestamo Specification

## Purpose

TBD - created by archiving change us-19-importe-prestamo. Update Purpose after archive.

## Requirements

### Requirement: Importe estándar del préstamo al devolver (R1)

Convenciones (origen: épica E3, historias [US-19], issue #60, y [US-20], issue #61): el reloj es `now` inyectado; horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1); salvo que un escenario diga otra cosa, el reloj está en martes 1-dic-2026 09:50 (`2026-12-01T08:50:00.000Z`) y el estado es el de `seed(db)` de E1 más la fila `prestamo` PRE-T1 del design; u1 actúa con la cabecera `X-Usuario-Id`; importes en céntimos enteros; devolución en `ST-05` (activa, con docks libres).

El sistema MUST, ante `POST /api/prestamos/:id/devolver` con éxito (spec `devolucion-vehiculo`), calcular `minutos` como en esa spec (duración `fin - inicio` redondeada hacia arriba al minuto) y después `importeCent` sobre esos `minutos`, guardarlo en la fila `prestamo` y devolverlo en el Prestamo de la respuesta 200 junto con `recargoCent` y `bonoAplicado`. En esta historia `recargoCent` = 0 (tope y recargo son de [US-21] y [US-22]); `bonoAplicado` es `null` cuando el titular no tiene bono vigente al inicio del préstamo (requisito "Bono vigente al inicio del préstamo (R2)"). Sin bono, la tarifa estándar es: para `BICI`, 0 céntimos si `minutos` <= 30 y, si no, 50 céntimos por cada bloque de 15 minutos o fracción de los minutos que superan 30, es decir `50 * ceil((minutos - 30) / 15)`; para `PATINETE`, `50 + 15 * minutos`. El cálculo estándar se expresa en la función pura `calcularImporteBase(tipo, minutos)`. (Origen: E3 tabla "Tarifas", R1, [US-19])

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

### Requirement: Bono vigente al inicio del préstamo (R2)

Convenciones (origen: épica E3, historia [US-20], issue #61): las de `Importe estándar del préstamo al devolver (R1)`; datos de partida en el `design.md` del change. Los bonos salen de la tabla `bono` (`id`, `usuario_id`, `tipo` `BASICO`/`PLUS`, `desde`, `hasta` en `YYYY-MM-DD`); `seed(db)` carga `BON-01` (u2, `PLUS`, `2026-11-15` a `2026-12-14`) y `BON-02` (u3, `BASICO`, `2026-11-01` a `2026-11-30`); u1 no tiene bono.

El sistema MUST, al devolver con éxito un préstamo (`POST /api/prestamos/:id/devolver`), buscar el bono del titular del préstamo (`prestamo.usuario_id`) vigente en el día de `prestamo.inicio` en `Europe/Madrid`, no en el de la devolución: un bono está vigente si `desde` <= día de `inicio` <= `hasta`, ambos incluidos. Con ese bono, `importeCent` se calcula así: `BICI` con `BASICO` o `PLUS`, 60 minutos gratis y 50 céntimos por cada bloque de 15 minutos o fracción de los que superan 60 (`50 * ceil(max(0, minutos - 60) / 15)`); `PATINETE` con `PLUS`, el importe de `calcularImporteBase` por 50 %, redondeado al céntimo con `.5` hacia arriba; `PATINETE` con `BASICO`, igual que sin bono. `bonoAplicado` es el `tipo` del bono vigente al inicio (`"BASICO"` o `"PLUS"`) siempre que haya uno, aunque no cambie el importe (p. ej. `BASICO` en patinete); es `null` si no hay bono vigente al inicio. El importe y `bonoAplicado` se guardan en `importe_cent` y `bono_aplicado` de la fila y se devuelven en el Prestamo de la respuesta 200. Se expresa en las funciones puras `bonoVigente(bonos, inicio)` y `calcularImporte(tipo, minutos, bono)` (`domain/tarifas.ts`). (Origen: E3 tabla "Bono", R1, R2, [US-20])

#### Scenario: [US-20] CA1 Bono Plus en bici

- **GIVEN** la fila PRE-T1 de u2 sobre B-001 con `inicio` `2026-12-01T07:20:00.000Z` (90 minutos hasta el reloj)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` y cabecera `X-Usuario-Id: u2`
- **THEN** la respuesta es 200 con `minutos = 90`, `importeCent = 100` (60 gratis, 30 extra = 2 bloques) y `bonoAplicado = "PLUS"`; y la fila PRE-T1 tiene `importe_cent = 100` y `bono_aplicado = 'PLUS'`

#### Scenario: [US-20] CA2 Bono Plus en patinete

- **GIVEN** la fila PRE-T1 de u2 sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 10`, `importeCent = 100` (200 x 50 %) y `bonoAplicado = "PLUS"`

#### Scenario: [US-20] CA3 Bono Básico en bici

- **GIVEN** la fila `bono` `BON-T1` (u1, `BASICO`, `2026-11-20` a `2026-12-19`) y la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T07:50:00.000Z` (60 minutos)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 60`, `importeCent = 0` y `bonoAplicado = "BASICO"`

#### Scenario: [US-20] CA4 Bono Básico no cambia el patinete

- **GIVEN** `BON-T1` como en CA3, la fila PRE-T1 de u1 sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos) y, como control, la fila PRE-T2 de u2 sobre P-002 con el mismo `inicio`
- **WHEN** u1 devuelve PRE-T1 y u2 devuelve PRE-T2 con `POST /api/prestamos/:id/devolver` y `{ "estacionId": "ST-05" }`
- **THEN** PRE-T1 responde 200 con `minutos = 10`, `importeCent = 200` y `bonoAplicado = "BASICO"`; y el control PRE-T2 responde 200 con `importeCent = 100` y `bonoAplicado = "PLUS"`

#### Scenario: [US-20] CA5 bono caducado

- **GIVEN** la fila PRE-T1 de u3 sobre B-001 con `inicio` `2026-12-01T07:50:00.000Z` (60 minutos; el bono `BON-02` de u3 acabó el 2026-11-30) y, como control, la fila PRE-T2 de u2 sobre B-002 con el mismo `inicio`
- **WHEN** u3 devuelve PRE-T1 y u2 devuelve PRE-T2 con `POST /api/prestamos/:id/devolver` y `{ "estacionId": "ST-05" }`
- **THEN** PRE-T1 responde 200 con `importeCent = 100` y `bonoAplicado = null`; y la fila PRE-T1 tiene `bono_aplicado = NULL`; y el control PRE-T2 responde 200 con `importeCent = 0` y `bonoAplicado = "PLUS"`

#### Scenario: [US-20] CA6 manda el bono vigente al inicio, no a la devolución

- **GIVEN** el reloj en `2026-12-15T00:20:00.000Z` (01:20 Madrid del 15-dic) y la fila PRE-T1 de u2 sobre B-001 con `inicio` `2026-12-14T22:50:00.000Z` (23:50 Madrid del 14-dic, último día de `BON-01`; 90 minutos)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 90`, `importeCent = 100` y `bonoAplicado = "PLUS"` (sin bono serían 200: 60 minutos extra = 4 bloques)

#### Scenario: [US-20] CA7 el bono cubre desde `desde` hasta `hasta`, ambos incluidos

- **GIVEN** el reloj en `2026-11-15T01:00:00.000Z`; la fila PRE-T1 de u2 sobre B-001 con `inicio` `2026-11-14T23:30:00.000Z` (00:30 Madrid del 15-nov = `desde` de `BON-01`; 90 minutos) y, como control, la fila PRE-T2 de u2 sobre B-002 con `inicio` `2026-11-14T22:59:00.000Z` (23:59 Madrid del 14-nov, un día antes de `desde`; 121 minutos)
- **WHEN** u2 devuelve PRE-T1 y PRE-T2 con `POST /api/prestamos/:id/devolver` y `{ "estacionId": "ST-05" }`
- **THEN** PRE-T1 responde 200 con `bonoAplicado = "PLUS"` e `importeCent = 100`; y el control PRE-T2 responde 200 con `bonoAplicado = null` e `importeCent = 350` (91 minutos extra = 7 bloques)

#### Scenario: [US-20] CA8 redondeo del descuento al céntimo, .5 hacia arriba

- **GIVEN** la fila PRE-T1 de u2 sobre P-001 con `inicio` `2026-12-01T08:39:00.000Z` (11 minutos; importe sin bono 215)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 11`, `importeCent = 108` y `bonoAplicado = "PLUS"`; y la fila PRE-T1 tiene `importe_cent = 108`

### Requirement: Tope diario de tarifas (R3)

Convenciones (origen: épica E3, historia [US-21], issue #62): las de `Importe estándar del préstamo al devolver (R1)` y `Bono vigente al inicio del préstamo (R2)`; datos de partida en el `design.md` del change. Salvo que se diga otra cosa, reloj `2026-12-01T08:50:00.000Z` (09:50 Madrid), u1 sin bono, devolución en `ST-05`.

El sistema MUST, al devolver con éxito un préstamo (`POST /api/prestamos/:id/devolver`), limitar `importeCent` a lo que falte hasta el tope diario de 600 céntimos (constante `TOPE_DIARIO_CENT = 600`): `importeCent` = `min(importeCalculado, max(0, 600 - pagadoHoy))`, donde `importeCalculado` es el importe tras bono de `Bono vigente al inicio del préstamo (R2)` (el tope se aplica después del bono) y `pagadoHoy` es la suma de `importe_cent` de las filas `prestamo` del titular (`prestamo.usuario_id`) con `estado = 'FINALIZADO'` cuyo `fin`, en `Europe/Madrid`, cae en el mismo día natural que el `fin` de la devolución en curso (el reloj `now`). Las filas con `importe_cent` NULL cuentan 0. El recargo (`recargo_cent`) NO cuenta para `pagadoHoy`. El préstamo que se devuelve no cuenta (aún no está FINALIZADO). El valor limitado se guarda en `importe_cent` y se devuelve en el Prestamo de la respuesta 200; `bonoAplicado` y `minutos` no cambian por el tope. Se expresa en las funciones puras `aplicarTope(importeCent, pagadoHoyCent)` y `totalPagadoDia(prestamos, instante)` (`domain/tarifas.ts`). (Origen: E3 R3, R4, [US-21])

#### Scenario: [US-21] CA1 el importe se limita a lo que falta hasta el tope

- **GIVEN** las filas FINALIZADAS de u1 PRE-T0 (`importe_cent` 300, `recargo_cent` 0) y PRE-T0B (`importe_cent` 200, `recargo_cent` 500), ambas con `fin` el 1-dic-2026 (pagado hoy 500: el recargo no cuenta), y la fila PRE-T1 de u1 sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; 200 sin tope)
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 10` e `importeCent = 100` (600 - 500); y la fila PRE-T1 tiene `importe_cent = 100`

#### Scenario: [US-21] CA1b el tope se aplica después del bono

- **GIVEN** la fila FINALIZADA PRE-T0 de u2 (`importe_cent` 550, `recargo_cent` 0, `fin` el 1-dic-2026) y la fila PRE-T1 de u2 sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; 200 sin bono, 100 con `PLUS`)
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `importeCent = 50` (min(100, 600 - 550)) y `bonoAplicado = "PLUS"` (limitar antes del bono daría 25)

#### Scenario: [US-21] CA1c límites de `aplicarTope` y `totalPagadoDia` en la función pura

- **GIVEN** las funciones puras `aplicarTope` y `totalPagadoDia`
- **WHEN** se llama a `aplicarTope` con `(200, 500)`, `(200, 600)`, `(200, 700)`, `(50, 500)`, `(100, 0)` y `(950, 0)`; y a `totalPagadoDia` con instante `2026-12-02T08:00:00.000Z` y préstamos `[{ fin: '2026-12-01T22:59:00.000Z', importeCent: 300 }, { fin: '2026-12-01T23:00:00.000Z', importeCent: 100 }, { fin: '2026-12-02T10:00:00.000Z', importeCent: 40 }, { fin: '2026-12-02T09:00:00.000Z', importeCent: null }]`
- **THEN** `aplicarTope` devuelve 100, 0, 0, 50, 100 y 600 respectivamente; y `totalPagadoDia` devuelve 140 (100 + 40: el de las 23:59 Madrid del 1-dic no cuenta; el de `2026-12-01T23:00:00.000Z`, 00:00 Madrid del 2-dic, sí; el `null` cuenta 0)

#### Scenario: [US-21] CA2 tope ya alcanzado

- **GIVEN** la fila FINALIZADA PRE-T0 de u1 (`importe_cent` 600, `recargo_cent` 0, `fin` el 1-dic-2026), la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T08:04:00.000Z` (46 minutos; 100 sin tope) y, como control del mismo endpoint, la fila PRE-T2 de u5 (sin pagos hoy) sobre B-002 con el mismo `inicio`
- **WHEN** u1 devuelve PRE-T1 y u5 devuelve PRE-T2 con `POST /api/prestamos/:id/devolver` y `{ "estacionId": "ST-05" }`
- **THEN** PRE-T1 responde 200 con `minutos = 46` e `importeCent = 0`, y su fila tiene `importe_cent = 0`; y el control PRE-T2 responde 200 con `importeCent = 100`

#### Scenario: [US-21] CA3 cuenta el día de la devolución, no el de inicio

- **GIVEN** el reloj en `2026-12-01T23:10:00.000Z` (00:10 Madrid del 2-dic); la fila FINALIZADA PRE-T0 de u1 (`importe_cent` 600, `recargo_cent` 0, `fin` `2026-12-01T10:00:00.000Z`, 1-dic Madrid) y la fila PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T22:24:00.000Z` (23:24 Madrid del 1-dic; 46 minutos; 100 sin tope); y, como control del mismo día de la devolución, la fila FINALIZADA PRE-T0C de u5 (`importe_cent` 600, `recargo_cent` 0, `fin` `2026-12-01T23:05:00.000Z`, 00:05 Madrid del 2-dic) y la fila PRE-T2 de u5 sobre B-002 con el mismo `inicio` que PRE-T1 (46 minutos; 100 sin tope)
- **WHEN** u1 devuelve PRE-T1 y u5 devuelve PRE-T2 con `POST /api/prestamos/:id/devolver` y `{ "estacionId": "ST-05" }`
- **THEN** PRE-T1 responde 200 con `minutos = 46` e `importeCent = 100` (el tope del 2-dic no tiene pagos de u1; los 600 del 1-dic no cuentan), y su fila tiene `importe_cent = 100`; y el control PRE-T2 responde 200 con `importeCent = 0` (los 600 de PRE-T0C caen en el 2-dic de Madrid)

### Requirement: Recargo de la devolución libre (C5)

Convenciones (origen: CR1 regla C5, historia [US-16], issue #58): las de `Importe estándar del préstamo al devolver (R1)`, `Bono vigente al inicio del préstamo (R2)` y `Tope diario de tarifas (R3)`; datos de partida en el `design.md` del change. Salvo que se diga otra cosa, reloj `2026-12-01T08:50:00.000Z` (09:50 Madrid), préstamo PRE-T1 de u1 sobre P-017 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; importe sin bono ni tope 200), zonas semilla Z-01 y Z-03 `LIBRE`, Z-02 `PROHIBIDA`. El total de un viaje es `importeCent + recargoCent`. Si la devolución libre además queda `excedido` (R4, [US-22]), `recargoCent` suma los dos recargos (100 + 500), salvo que aplique R7 ([US-28]), que lo deja en 0.

El sistema MUST, al devolver con éxito un préstamo con `POST /api/prestamos/:id/devolver` y `{ "zonaId" }` de una zona `LIBRE` (spec `devolucion-vehiculo`), fijar `recargoCent = 100` (constante `RECARGO_LIBRE_CENT = 100`), guardarlo en `recargo_cent` de la fila `prestamo` y devolverlo en el Prestamo de la respuesta 200. Con `{ "estacionId" }` el recargo es 0. El recargo se suma al importe después de bono y tope: NO se descuenta con el bono (R2) y NO cuenta para `pagadoHoy` del tope (R3), por lo que `importeCent` se calcula exactamente como en R1-R3. Orden de validación y cálculo: primero las validaciones de `devolucion-vehiculo` en su orden (`NO_ES_TITULAR`, `DEVOLUCION_LIBRE_NO_PERMITIDA`, `ZONA_PROHIBIDA`, `DEVOLUCION_LIBRE_BLOQUEADA`, y en estación `ESTACION_NO_OPERATIVA`, `ESTACION_LLENA`); solo si todas pasan, `minutos`, bono, `importeCent` (bono, después tope) y `recargoCent`. Una devolución rechazada NO cobra recargo: la fila PRE-T1 sigue `EN_CURSO` con `recargo_cent` NULL (sin cobrar). El cálculo se expresa en la función pura `recargoDevolucionLibre(esLibre)` (`domain/tarifas.ts`). (Origen: CR1 C5, ejemplos del CR, [US-16]). Fuera de alcance de esta historia: campo `totalCent` en la respuesta (los escenarios comprueban `importeCent` y `recargoCent`); recargo por exceso de 4 h (E3 R4, [US-22], #63) y su suma con este recargo; que el recargo aparezca en el préstamo EN_CURSO o en la UI ("Mi cuenta", [US-25]).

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

- **GIVEN** la fila FINALIZADO PRE-T0 de u1 (`importe_cent` 500, `recargo_cent` 100, devolución libre en `Z-01`, `fin` el 1-dic-2026) y la fila PRE-T1 de u1 sobre P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; 200 sin tope)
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

### Requirement: Sin cargo si el titular reporta una avería grave durante el préstamo (R7)

Convenciones (origen: épica E4, historia [US-28], issue #77, regla R7; importes de la épica E3): las de `Importe estándar del préstamo al devolver (R1)`: reloj `now` inyectado, horas en `Europe/Madrid` (el 1-dic-2026 es UTC+1), importes en céntimos enteros, usuario por cabecera `X-Usuario-Id`, rutas bajo `/api`. Datos de partida y valores de reloj de cada escenario en el `design.md` del change. La tabla `incidencia` tras `seed(db)` contiene solo `INC-01` (B-060, u2, `GRAVE`, `ABIERTA`, 29-nov-2026).

El sistema MUST, al devolver con éxito un préstamo (`POST /api/prestamos/:id/devolver`, con `{ estacionId }` o con `{ zonaId }`), responder y guardar `importeCent = 0` y `recargoCent = 0` (`importe_cent` y `recargo_cent` a 0, no NULL) cuando el titular del préstamo (`prestamo.usuario_id`) ha reportado una incidencia `GRAVE` sobre el vehículo del préstamo (`prestamo.vehiculo_id`) durante el préstamo: existe una fila `incidencia` con `usuario_id = prestamo.usuario_id`, `vehiculo_id = prestamo.vehiculo_id`, `gravedad = 'GRAVE'` y `creada_en` mayor o igual que `prestamo.inicio` (comparación por instante: una incidencia creada en el mismo instante del `inicio` cuenta, una creada 1 ms antes no). El `estado` de la incidencia no importa: una `GRAVE` ya `RESUELTA` también anula el cobro. No anulan el cobro una incidencia `LEVE`, una `GRAVE` reportada por otro usuario, una `GRAVE` sobre otro vehículo ni una `GRAVE` creada antes del `inicio` del préstamo; en esos casos `importeCent` y `recargoCent` salen como hasta ahora (R1, R2 y R3). La regla se aplica sobre el resultado final: `importeCent` tras bono y tope y cualquier recargo por exceso se sustituyen por 0, de modo que prevalece sobre R1, R2, R3 y sobre el recargo de [US-22]. `bonoAplicado` (bono vigente al inicio, R2), `minutos` y `excedido` no cambian por esta regla (un viaje de más de 4 h sigue con `excedido = true`). Se expresa en la función pura `titularReportoGrave(incidencias, prestamo)` (`domain/incidencias.ts`), que no recibe el `estado` de las incidencias. (Origen: E4 R7 primera frase, E3 R3 y R4, [US-28])

#### Scenario: [US-28] CA1 titular reporta grave durante el préstamo, no se cobra

- **GIVEN** el estado semilla, el reloj a las 09:10 (`2026-12-01T08:10:00.000Z`), que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201, préstamo `EN_CURSO` con `id` = `<prestamoId>`, B-006 es una bici) y después `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` (201, `creada_en` igual al `inicio`), y el reloj avanzado a las 09:22 (`2026-12-01T08:22:00.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/<prestamoId>/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 12`, `importeCent = 0`, `recargoCent = 0`, `bonoAplicado = null` y `excedido = false`; la fila `prestamo` tiene `importe_cent = 0` y `recargo_cent = 0` (no NULL); y, como control (la bici de 12 minutos es gratis también sin la regla), en una BD nueva con la misma secuencia pero con el reloj avanzado a las 09:56 (`2026-12-01T08:56:00.000Z`) la devolución responde 200 con `minutos = 46` e `importeCent = 0` (sin la incidencia serían 100)

#### Scenario: [US-28] CA1b titular que reporta grave en la función pura

- **GIVEN** la función pura `titularReportoGrave(incidencias, prestamo)` con `prestamo = { usuarioId: 'u1', vehiculoId: 'B-006', inicio: new Date('2026-12-01T08:10:00.000Z') }` y `incidencias` una lista de `{ vehiculoId, usuarioId, gravedad, creadaEn }` (sin `estado`)
- **WHEN** se llama con: (1) `[]`; (2) `[{ vehiculoId: 'B-006', usuarioId: 'u1', gravedad: 'GRAVE', creadaEn: 2026-12-01T08:10:00.000Z }]`; (3) la misma con `creadaEn` `2026-12-01T08:09:59.999Z`; (4) la misma con `creadaEn` `2026-12-01T08:22:00.000Z`; (5) la de (2) con `usuarioId: 'u2'`; (6) la de (2) con `gravedad: 'LEVE'`; (7) la de (2) con `vehiculoId: 'B-007'`; (8) `[{ vehiculoId: 'B-006', usuarioId: 'u1', gravedad: 'LEVE', creadaEn: 2026-12-01T08:15:00.000Z }, { vehiculoId: 'B-006', usuarioId: 'u1', gravedad: 'GRAVE', creadaEn: 2026-12-01T08:20:00.000Z }]`
- **THEN** devuelve `false`, `true`, `false`, `true`, `false`, `false`, `false` y `true` respectivamente

#### Scenario: [US-28] CA2 sin cobro aunque el viaje tuviera importe

- **GIVEN** el estado semilla, el reloj a las 09:10, que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201, `id` = `<prestamoId>`) y después `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }` (201), y el reloj avanzado a las 09:56 (`2026-12-01T08:56:00.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/<prestamoId>/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 46`, `importeCent = 0` y `recargoCent = 0` (sin la incidencia serían 100: 16 minutos extra = 2 bloques); y la fila `prestamo` tiene `importe_cent = 0` y `recargo_cent = 0`

#### Scenario: [US-28] CA2b qué cuenta como "el titular reporta" (instante, vehículo y estado)

- **GIVEN** el estado semilla, el reloj `2026-12-01T08:50:00.000Z` y, en una BD nueva por variante, la fila `prestamo` PRE-T1 de u1 sobre B-001 con `inicio` `2026-12-01T08:04:00.000Z` (46 minutos; 100 sin la regla; B-001 `EN_USO`) más una fila `incidencia` `INC-T1` de u1 con `tipo` `FRENOS`, `gravedad` `GRAVE`, `descripcion` "Frenos sin respuesta" y: (a) `vehiculo_id` B-001, `estado` `ABIERTA`, `creada_en` `2026-12-01T08:03:59.999Z`; (b) `vehiculo_id` B-001, `estado` `ABIERTA`, `creada_en` `2026-12-01T08:04:00.000Z`; (c) `vehiculo_id` B-002, `estado` `ABIERTA`, `creada_en` `2026-12-01T08:30:00.000Z`; (d) `vehiculo_id` B-001, `estado` `RESUELTA`, `creada_en` `2026-12-01T08:30:00.000Z`, `resuelta_en` `2026-12-01T08:40:00.000Z`
- **WHEN** u1 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "estacionId": "ST-05" }` en cada variante
- **THEN** todas responden 200 con `minutos = 46`; (a) `importeCent = 100` (la incidencia es 1 ms anterior al `inicio`); (b) `importeCent = 0` y `recargoCent = 0` (mismo instante que el `inicio`); (c) `importeCent = 100` (la `GRAVE` es de otro vehículo); (d) `importeCent = 0` y `recargoCent = 0` (la incidencia está `RESUELTA`)

#### Scenario: [US-28] CA2c el bono vigente se registra y la devolución en zona también queda sin cargo

- **GIVEN** el estado semilla (u2 tiene `BON-01` `PLUS` vigente el 1-dic), el reloj `2026-12-01T08:50:00.000Z`, la fila `prestamo` PRE-T1 de u2 sobre el patinete P-001 con `inicio` `2026-12-01T08:40:00.000Z` (10 minutos; 100 con `PLUS` sin la regla; P-001 `EN_USO`) y la fila `incidencia` `INC-T1` de u2 sobre P-001 con `tipo` `FRENOS`, `gravedad` `GRAVE`, `estado` `ABIERTA`, `descripcion` "Frenos sin respuesta" y `creada_en` `2026-12-01T08:41:00.000Z`
- **WHEN** u2 hace `POST /api/prestamos/PRE-T1/devolver` con `{ "zonaId": "Z-01" }`
- **THEN** la respuesta es 200 con `minutos = 10`, `estacionDestinoId = null`, `importeCent = 0`, `recargoCent = 0` y `bonoAplicado = "PLUS"`; la fila `prestamo` tiene `importe_cent = 0`, `recargo_cent = 0` y `bono_aplicado = 'PLUS'`; y, como control, en una BD nueva con la misma fila pero con `INC-T1` de `tipo` `LUCES` y `gravedad` `LEVE`, la devolución responde 200 con `importeCent = 100` y `bonoAplicado = "PLUS"`

#### Scenario: [US-28] CA3 sin recargo aunque el viaje exceda las 4 horas

- **GIVEN** el estado semilla, el reloj a las 09:10, que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201, `id` = `<prestamoId>`) y después `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` (201), y el reloj avanzado a las 13:30 (`2026-12-01T12:30:00.000Z`)
- **WHEN** u1 hace `POST /api/prestamos/<prestamoId>/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 260`, `excedido = true`, `importeCent = 0` y `recargoCent = 0` (sin la incidencia el importe sería 600, el tope diario); y la fila `prestamo` tiene `excedido = 1`, `importe_cent = 0` y `recargo_cent = 0`

#### Scenario: [US-28] CA4 una incidencia leve del titular no anula el cobro

- **GIVEN** el estado semilla, el reloj a las 09:10, que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201, `id` = `<prestamoId>`) y después `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "LUCES", "descripcion": "Luz trasera floja" }` (201), y el reloj avanzado a las 09:56
- **WHEN** u1 hace `POST /api/prestamos/<prestamoId>/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 46`, `importeCent = 100` y `recargoCent = 0`; y, como control, en una BD nueva con la misma secuencia pero reportando `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` en lugar de `LUCES`, la devolución responde 200 con `importeCent = 0` (escenario CA2)

#### Scenario: [US-28] CA5 una grave reportada por otra persona no anula el cobro

- **GIVEN** el estado semilla, el reloj a las 09:10, que u1 ha hecho `POST /api/vehiculos/B-006/desbloquear` (201, `id` = `<prestamoId>`) y que u2 ha hecho `POST /api/vehiculos/B-006/incidencias` con `{ "tipo": "FRENOS", "descripcion": "Frenos sin respuesta" }` (201), y el reloj avanzado a las 09:56
- **WHEN** u1 hace `POST /api/prestamos/<prestamoId>/devolver` con `{ "estacionId": "ST-05" }`
- **THEN** la respuesta es 200 con `minutos = 46`, `importeCent = 100` y `recargoCent = 0`; y, como control, en una BD nueva con la misma secuencia pero con la incidencia `FRENOS` reportada por u1 en lugar de u2, la devolución responde 200 con `importeCent = 0`
