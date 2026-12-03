# Design

## Context

Épica E3 (`docs/epicas/E3.md`), historia [US-22] (issue #63), regla R4. Parte de [US-19], [US-20] y [US-21] (`tarifa-prestamo`) y de [US-10] (`excedido`, `superaLimite`, en `devolucion-vehiculo`). La columna `prestamo.recargo_cent` ya existe y hoy se guarda como 0.

## Goals / Non-Goals

**Goals:** fijar `recargoCent` (0 o 500) según `excedido`, guardarlo y responder `totalCent`.

**Non-Goals:** penalización/bloqueo (US-23), "Mi cuenta" (US-25), cambios de esquema, endpoints nuevos.

## Decisions

- **Spec:** `modify-spec` sobre `tarifa-prestamo`, solo ADDED el requisito "Recargo por exceso de uso y total (R4)"; R1, R2 y R3 no se modifican. La frase de R1 "recargoCent = 0 en esta historia" queda superada por el nuevo requisito (lo dice su párrafo de convenciones); los escenarios de R1 (30 y 10 minutos, no excedidos) siguen dando 0.
- **Importe:** 500 céntimos fijos (E3 R4: 5,00 €; ejemplo "Recargo": 6,00 + 5,00 = 11,00 €, comprobado: 600 + 500 = 1100).
- **`excedido`:** el ya calculado en la ruta con `superaLimite(inicio, instante)` (`minutos > 240`, estricto). No se vuelve a calcular.
- **`totalCent`:** derivado, solo en la respuesta; no hay columna.
- **Recargo y tope:** el recargo no se suma a `pagadoHoy` (ya cierto: `totalPagadoDia` solo suma `importe_cent`).
- **Tests existentes revisados** (lecciones US-19/US-21): ninguno compara el cuerpo completo de `POST /devolver` con `toEqual`; `e3-us-19` comprueba `recargoCent = 0` en devoluciones de 30 y 10 minutos (no excedidas), siguen válidas; `e2-us-10` y `cr1-us-13` devuelven préstamos excedidos pero solo comprueban `minutos`/`excedido`/estado, no `recargoCent` ni importes; `e3-us-21` no devuelve préstamos excedidos y sus filas previas usan `recargo_cent` 500 solo como dato. No hay que editar tests existentes. `e2-us-11` hace `toEqual` sobre `GET /api/prestamos/en-curso`, que no cambia.

## Risks / Trade-offs

- Ninguno relevante: CA2 pasaría por casualidad con cualquier regla si los datos fueran 600/500; con 300/500 distingue (200 frente a 0).

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver` (existente), cabecera `X-Usuario-Id`, cuerpo `{ "estacionId": "ST-05" }`. Respuesta 200: Prestamo con `excedido`, `importeCent`, `recargoCent` y el campo nuevo `totalCent`. Sin errores nuevos.

### Funciones puras (`apps/api/src/domain/tarifas.ts`)

```ts
export const RECARGO_EXCESO_CENT = 500;
export function calcularRecargo(excedido: boolean): number; // excedido ? 500 : 0
```

La ruta usa `calcularRecargo(excedido)` en lugar de `const recargoCent = 0` y añade `totalCent: importeCent + recargoCent` a la respuesta.

### Datos de partida

Sobre `seed(db)`; u1 y u5 sin bono y sin pagos previos. Filas EN_CURSO como en US-21 (vehículo en `EN_USO` con `estacion_id = NULL`, `estacion_origen_id = 'ST-01'`, `fin = NULL`, `minutos = NULL`, `excedido = 0`, `importe_cent`/`recargo_cent`/`bono_aplicado` NULL; `codigo` `BC-T001`/`BC-T002`). Devolución a `ST-05`. Reloj `2026-12-01T08:50:00.000Z`.

| Escenario | Filas EN_CURSO | Esperado |
|---|---|---|
| CA1 | PRE-T1: u1, B-001, `inicio` `2026-12-01T04:30:00.000Z` (260 min) | importe 600, recargo 500, total 1100 |
| CA3 | PRE-T1: u1, B-001, `inicio` `2026-12-01T08:04:00.000Z` (46 min); control PRE-T2: u5, B-002, `inicio` `2026-12-01T04:30:00.000Z` (260 min) | PRE-T1 100 / 0 / 100; PRE-T2 recargo 500, total 1100 |
| CA3b | PRE-T1: u1, B-001, `inicio` `2026-12-01T04:50:00.000Z` (240 min); PRE-T2: u5, B-002, `inicio` `2026-12-01T04:49:00.000Z` (241 min) | PRE-T1 600 / 0 / 600, `excedido` false; PRE-T2 600 / 500 / 1100, `excedido` true |
| CA3c | (sin BD) | `calcularRecargo(true)` 500, `(false)` 0 |
| CA2 | Previa FINALIZADA PRE-T0: u1, B-003, `estacion_origen_id` `ST-01`, `estacion_destino_id` `ST-05`, `inicio` `2026-12-01T02:10:00.000Z`, `fin` `2026-12-01T06:30:00.000Z`, `minutos` 260, `estado` `FINALIZADO`, `excedido` 1, `importe_cent` 300, `recargo_cent` 500, `codigo` `BC-T010` (no se devuelve ni toca el vehículo). EN_CURSO PRE-T1: u1, P-001, `inicio` `2026-12-01T08:40:00.000Z` (10 min; 200 sin tope) | importe 200, recargo 0, total 200, `excedido` false |

Cifras recalculadas a mano: 260 min de 04:30Z a 08:50Z (4 h 20); bici sin bono `50 * ceil(230/15)` = 50 x 16 = 800, tope 600 - 0 = 600; 240 min: `50 * ceil(210/15)` = 700, topado 600; 241 min: `50 * ceil(211/15)` = 50 x 15 = 750, topado 600; 46 min: `50 * ceil(16/15)` = 100; totales 600 + 500 = 1100; CA2 patinete 10 min = 50 + 10 x 15 = 200, pagado hoy 300 (el recargo 500 no cuenta), 600 - 300 = 300, min(200, 300) = 200, total 200 + 0 = 200; si el recargo contara, pagado 800 y importe 0. PRE-T0 de 02:10Z a 06:30Z = 260 min. Sin código CA2 falla porque la respuesta no trae `totalCent`.

No hay UI en esta historia.
