## ADDED Requirements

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
