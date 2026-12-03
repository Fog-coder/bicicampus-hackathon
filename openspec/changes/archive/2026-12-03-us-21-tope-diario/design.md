# Design

## Context

Épica E3 (`docs/epicas/E3.md`), historia [US-21] (issue #62), regla R3. Parte de [US-19] y [US-20] (`tarifa-prestamo`): `calcularImporteBase`, `calcularImporte`, `bonoVigente` y las columnas `importe_cent`, `recargo_cent`, `bono_aplicado` de `prestamo` ya existen. Recargo y bloqueo son de US-22 y US-23.

## Goals / Non-Goals

**Goals:** limitar `importeCent` al tope diario de 600 céntimos según lo ya pagado el día de la devolución.

**Non-Goals:** recargo (US-22), "Mi cuenta" y su UI (US-25, donde pasa el CA de UI como CA8), contratar bono, endpoints nuevos.

## Decisions

- **Spec:** `modify-spec` sobre `tarifa-prestamo` (misma capacidad, mismo endpoint). Solo se AÑADE el requisito "Tope diario de tarifas (R3)"; no se modifica R1 ni R2 (sus escenarios, con 0 pagos previos del titular ese día, siguen iguales). La frase de R1 "tope y recargo son de US-21 y US-22" queda como contexto histórico: `recargoCent` sigue en 0 hasta US-22.
- **Lo ya pagado hoy:** `pagadoHoy` = suma de `prestamo.importe_cent` del titular con `estado = 'FINALIZADO'` y `fin` en el mismo día natural (`Europe/Madrid`) que el `fin` de la devolución (= `now`). `recargo_cent` no entra (R4). La fila que se devuelve está `EN_CURSO` hasta el `UPDATE`, así que no cuenta; se lee antes de actualizar. Filas con `importe_cent` NULL (préstamos anteriores a E3) cuentan 0. Sin columnas nuevas: el día se calcula en TypeScript con `Intl`/zona `Europe/Madrid` sobre `fin` (ISO UTC), no con `date()` de SQLite.
- **Orden con el bono:** primero `calcularImporte(tipo, minutos, bono)` (US-20), después `aplicarTope`. Lo fija CA1b.
- **Tests existentes revisados** (lecciones US-13 y US-19): no hay cambio de esquema ni de `seed(db)`, así que `e2-us-7` (`toEqual` de la fila completa) no se ve afectado. Los tests que insertan préstamos FINALIZADOS lo hacen sin `importe_cent` (NULL = 0): `e2-us-6`, `e2-us-7`, `e2-us-11`, `cr1-us-13`. `e3-us-19` devuelve un único préstamo de u1 sin pagos previos. `e3-us-20` devuelve dos préstamos del mismo usuario solo en CA7 (u2, mismo día: 100 y luego 350; suma 100, cabe en el tope, 350 sigue igual). No se editan tests existentes.
- Funciones puras en `domain/tarifas.ts`; el reloj solo interviene vía `now` ya inyectado en la ruta.

## Risks / Trade-offs

- Si dos devoluciones del mismo usuario se procesan a la vez, ambas leen el mismo `pagadoHoy` y el tope podría superarse; better-sqlite3 es síncrono y la lectura y el `UPDATE` se hacen en el mismo manejador, así que no ocurre en esta app.

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver` (existente, specs `devolucion-vehiculo` y `tarifa-prestamo`), cabecera `X-Usuario-Id`, cuerpo `{ "estacionId": "ST-05" }`. Respuesta 200: Prestamo con `importeCent` ya limitado. No hay endpoints nuevos ni errores nuevos (el tope no rechaza: reduce el importe, posiblemente a 0).

### Funciones puras (`apps/api/src/domain/tarifas.ts`)

```ts
export const TOPE_DIARIO_CENT = 600;
export function aplicarTope(importeCent: number, pagadoHoyCent: number): number; // min(importeCent, max(0, 600 - pagadoHoyCent))
export function totalPagadoDia(
  prestamos: { fin: Date; importeCent: number | null }[],
  instante: Date,
): number; // suma importeCent (null = 0) de los de `fin` en el mismo día natural de `instante` en Europe/Madrid
```

La ruta consulta `SELECT fin, importe_cent FROM prestamo WHERE usuario_id = ? AND estado = 'FINALIZADO'`, convierte `fin` a `Date` y llama a `totalPagadoDia(filas, now())`. Para CA1c el test pasa `new Date('...')` en `fin`.

### Datos de partida

Sobre `seed(db)` (`BON-01` u2 `PLUS`; u1 y u5 sin bono). El test inserta filas `prestamo`; las `PRE-T1`/`PRE-T2` son EN_CURSO como en US-19/US-20 (vehículo en `EN_USO` con `estacion_id = NULL`, `estacion_origen_id = 'ST-01'`, `fin = NULL`, `minutos = NULL`, `excedido = 0`, `importe_cent`/`recargo_cent`/`bono_aplicado` NULL; `codigo` `BC-T001`/`BC-T002`). Las filas previas PRE-T0 y PRE-T0B son FINALIZADAS: `estacion_origen_id = 'ST-01'`, `estacion_destino_id = 'ST-05'`, `minutos = 10`, `estado = 'FINALIZADO'`, `excedido = 0`, `codigo` `BC-T010`/`BC-T011`, `vehiculo_id = 'B-003'`, `inicio` = `fin` menos 10 minutos, e `importe_cent`, `recargo_cent` y `fin` según la tabla (no se devuelven, no tocan el vehículo). Devolución a `ST-05` (8 vehículos de 12 docks, caben 2). `fin` de la devolución = reloj. Reloj por defecto `2026-12-01T08:50:00.000Z` (09:50 Madrid, UTC+1).

| Escenario | Filas previas FINALIZADAS | Fila(s) EN_CURSO | Esperado |
|---|---|---|---|
| CA1 | PRE-T0: u1, 300, recargo 0, `fin` `2026-12-01T06:30:00.000Z`; PRE-T0B: u1, 200, recargo 500, `fin` `2026-12-01T07:30:00.000Z` | PRE-T1: u1, P-001, `inicio` `2026-12-01T08:40:00.000Z` (10 min; 200 sin tope) | 100 (600 - 500) |
| CA1b | PRE-T0: u2, 550, recargo 0, `fin` `2026-12-01T06:30:00.000Z` | PRE-T1: u2, P-001, `inicio` `2026-12-01T08:40:00.000Z` (10 min; 200 → 100 con `PLUS`) | 50, `PLUS` |
| CA1c | (sin BD) | (sin BD) | `aplicarTope` 100, 0, 0, 50, 100, 600; `totalPagadoDia` 140 |
| CA2 | PRE-T0: u1, 600, recargo 0, `fin` `2026-12-01T06:30:00.000Z` | PRE-T1: u1, B-001, `inicio` `2026-12-01T08:04:00.000Z` (46 min; 100 sin tope); control PRE-T2: u5, B-002, mismo `inicio` | PRE-T1 0; control PRE-T2 100 |
| CA3 | PRE-T0: u1, 600, recargo 0, `fin` `2026-12-01T10:00:00.000Z`; PRE-T0C: u5, 600, recargo 0, `fin` `2026-12-01T23:05:00.000Z` (00:05 Madrid del 2-dic), `codigo` `BC-T012` | reloj `2026-12-01T23:10:00.000Z` (00:10 Madrid del 2-dic); PRE-T1: u1, B-001, `inicio` `2026-12-01T22:24:00.000Z` (46 min; 100 sin tope); control PRE-T2: u5, B-002, mismo `inicio` | PRE-T1 100; control PRE-T2 0 |

Cifras recalculadas a mano: CA1 patinete 10 min = 50 + 10 x 15 = 200, 600 - 500 = 100; CA1b 200 x 50 % = 100, 600 - 550 = 50, y con el orden inverso min(200, 50) = 50 x 50 % = 25; CA2 y CA3 bici 46 min = 50 x ceil(16 / 15) = 100; CA3 de 22:24Z a 23:10Z = 46 min, u1 sin pagos el 2-dic = 100 y el control de u5 con 600 pagados el 2-dic Madrid = min(100, 0) = 0; CA1c `totalPagadoDia` 100 + 40 = 140.

No hay UI en esta historia.
