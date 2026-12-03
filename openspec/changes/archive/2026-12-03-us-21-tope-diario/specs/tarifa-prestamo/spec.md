## ADDED Requirements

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
