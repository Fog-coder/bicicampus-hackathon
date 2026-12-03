# Design

## Context

Quinta historia de E2. Amplía `devolucion-vehiculo` ([US-9], R10) con R11 y R12, y `mantenimiento-reservas` ([US-8]) con el marcado de exceso. Specs: `specs/devolucion-vehiculo/spec.md` y `specs/mantenimiento-reservas/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** bajar la batería del patinete al devolver (R11); marcar `excedido` al devolver y desde el mantenimiento (R12), con funciones puras y reloj inyectado.

**Non-Goals:** recargo y penalización (E3); UI (US-11); programar la ejecución periódica del mantenimiento.

## Decisions

Las ratifica el DEV al aprobar spec y design (salvo donde se cita la épica).

1. **R11 usa `minutos` redondeados** (R10, la épica dice `⌊minutos / 3⌋`): `bateria = max(0, bateria − Math.floor(minutos / 3))` solo si `tipo = 'PATINETE'`. Se escribe en la misma transacción que el cierre del préstamo.
2. **R12 «supera 4 h» = `minutos > 240`**: como `minutos` se redondea hacia arriba, `minutos > 240` equivale a duración real > 4 h exacta (4 h + 1 ms ya excede; 4 h exactas no).
3. **El mantenimiento no cambia su respuesta** (`{ reservasCaducadas }`): el marcado se comprueba en la tabla `prestamo`. Así no se rompe el contrato de [US-8]. Alternativa descartada: añadir `prestamosExcedidos` a la respuesta (obligaría a cambiar los tests de US-8 que comparan el cuerpo completo).
4. **El mantenimiento solo toca `excedido`** de `EN_CURSO`: `UPDATE prestamo SET excedido = 1 WHERE id IN (...)`; no finaliza ni libera el vehículo. Es idempotente.
5. **Devolver un préstamo ya marcado por el mantenimiento**: al superar 4 h el resultado es `excedido = true` igualmente (mismo criterio), así que no hace falta escenario propio.

## Interfaz y datos de prueba

### Endpoints

Sin rutas nuevas.

- `POST /api/prestamos/:id/devolver` (existente, [US-9]): mismo cuerpo `{ "estacionId" }` y misma respuesta 200; ahora `minutos` y `excedido` son los de R10 y R12, y la tabla `vehiculo` lleva la batería de R11 (no forma parte de la respuesta).
- `POST /api/mantenimiento/ejecutar` (existente, [US-8]): sin cuerpo ni cabecera; 200 `{ "reservasCaducadas": string[] }`.

### Funciones puras

`apps/api/src/domain/prestamos.ts` (sin BD):

```ts
export function bateriaTrasDevolucion(
  tipo: 'BICI' | 'PATINETE',
  bateria: number | null,
  minutos: number,
): number | null; // PATINETE: max(0, bateria - Math.floor(minutos / 3)); BICI: bateria sin cambios (null)
export function superaLimite(inicio: Date, fin: Date): boolean; // (fin - inicio) > 4 h exactas (240 * 60000 ms)
export function prestamosAExceder(
  prestamos: { id: string; estado: 'EN_CURSO' | 'FINALIZADO'; inicio: Date }[],
  now: Date,
): string[]; // ids de los EN_CURSO con superaLimite(inicio, now), en el orden recibido
```

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('<hora>'))` con `openDb(':memory:')` y `seed(db)`. Semilla usada: B-001 y B-002 `DISPONIBLE` en `ST-01` (`bateria` NULL); P-001 (100) en `ST-01`; P-017 (20) en `ST-06`; `ST-05` activa con docks libres. Reloj por defecto `2026-12-01T09:50:00+01:00` (`08:50Z`).

Filas extra que inserta el test tras `seed(db)` (misma fila PRE que [US-9] con vehículo parametrizado):

- **PRE(vehiculo, usuario, inicio)**: `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', <vehiculo>, <usuario>, <estación semilla del vehículo>, NULL, <inicio>, NULL, NULL, 'EN_CURSO', 0)` y `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = <vehiculo>`.
- **PRE2**: igual con `id = 'PRE-T2'`, `codigo = 'BC-T002'`.
- **BAT(id, n)**: `UPDATE vehiculo SET bateria = <n> WHERE id = <id>`.

| Escenario | Reloj (Madrid / Z) | Filas extra | Petición | Resultado |
|---|---|---|---|---|
| CA1 | 09:20 / `08:20Z` | PRE(P-017, u1, `08:10Z`) | u1 devolver PRE-T1 en `ST-05` | 200 `minutos` 10; P-017 `bateria` 17 |
| CA2 | 09:50 / `08:50Z` | BAT(P-001, 50); PRE(P-001, u1, `08:42Z`) | ídem | 200 `minutos` 8; P-001 `bateria` 48 |
| CA2b | n/a | n/a | `bateriaTrasDevolucion('PATINETE', 50, m)` con m = 0, 2, 3, 5, 6, 8; `('BICI', null, 40)` | 50, 50, 49, 49, 48, 48; `null` |
| CA3 | 09:50 / `08:50Z` | BAT(P-001, 2); PRE(P-001, u1, `08:20Z`) | ídem | 200 `minutos` 30; P-001 `bateria` 0 |
| CA4 | 09:50 / `08:50Z` | PRE(B-001, u1, `08:10Z`); PRE2(P-017, u2, `08:20Z`) | u1 devolver PRE-T1; u2 devolver PRE-T2, ambos en `ST-05` | 200 `minutos` 40, B-001 `bateria` NULL; 200, P-017 `bateria` 10 |
| CA5 | 13:30 / `12:30Z` | PRE(B-001, u1, `08:10Z`) | u1 devolver PRE-T1 en `ST-05` | 200 `minutos` 260, `excedido` true; fila `excedido` 1 |
| CA6 | 13:10 / `12:10Z` | PRE(B-001, u1, `08:10:00.000Z`); PRE2(B-002, u2, `08:09:59.999Z`) | u1 devolver PRE-T1; u2 devolver PRE-T2, ambos en `ST-05` | 200 `minutos` 240, `excedido` false; 200 `minutos` 241, `excedido` true |
| CA6b | n/a | n/a | `superaLimite(08:10:00.000Z, fin)` con fin `12:10:00.000Z`, `12:10:00.001Z`, `12:30:00.000Z` | false, true, true |
| CA7 | 09:50 / `08:50Z` | PRE(B-001, u1, `08:10Z`); PRE2(B-002, u2, `04:30Z`) | u1 devolver PRE-T1; u2 devolver PRE-T2, ambos en `ST-05` | 200 `minutos` 40, `excedido` false; 200 `minutos` 260, `excedido` true |
| CA8 | 13:30 / `12:30Z` | PRE(B-001, u1, `08:10Z`) | `POST /api/mantenimiento/ejecutar` | 200 `{ reservasCaducadas: [] }`; PRE-T1 `EN_CURSO`, `fin` NULL, `excedido` 1; B-001 `EN_USO`, `estacion_id` NULL |
| CA9 | 13:00 / `12:00Z` | PRE(B-001, u1, `08:10Z`); PRE2(B-002, u2, `04:30Z`) | `POST /api/mantenimiento/ejecutar` | 200; PRE-T1 `excedido` 0, `EN_CURSO`; PRE-T2 `excedido` 1 |
| CA9b | n/a | n/a | `prestamosAExceder([{P-A,EN_CURSO,08:10:00.000Z},{P-B,EN_CURSO,08:09:59.999Z},{P-C,FINALIZADO,04:00Z}], 12:10:00.000Z)` | `['P-B']` |

Notas: CA5 (4 h 20 min = 260 min); CA1: 20 − ⌊10/3⌋ = 17; CA4 control: 20 − ⌊30/3⌋ = 10.

## Risks / Trade-offs

- [Las specs de US-9 y US-8 siguen válidas: no se modifica ningún escenario existente] → los tests existentes no deben cambiar; los tests de US-8 siguen comparando `{ reservasCaducadas }`.
- [Si un test de US-9 ya devuelve `excedido = false` con préstamos cortos] → CA6/CA7 llevan un control de más de 4 h para que fallen sin implementación.
- [Discrepancia de código] ninguna comprobada: no se ha leído el código (la spec manda).
