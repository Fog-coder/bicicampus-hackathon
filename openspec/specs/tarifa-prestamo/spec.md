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
