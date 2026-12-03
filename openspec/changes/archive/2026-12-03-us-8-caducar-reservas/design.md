# Design

## Context

Tercera historia de E2. Reutiliza `reserva` y `vehiculo` (ya en `schema.sql`), `createApp(db, now)` y la regla de vencimiento de [US-7] (`now >= expira_en`). Spec: `specs/mantenimiento-reservas/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** caducar reservas vencidas con el reloj inyectado, sin cron; criterio de vencimiento en una función pura.

**Non-Goals:** marcar `excedido` los préstamos de más de 4 h (E2 R12, otra historia); programar la ejecución periódica; UI.

## Decisions

Las ratifica el DEV al aprobar spec y design.

1. **Disparador = endpoint** `POST /api/mantenimiento/ejecutar` (E2 R12 admite «endpoint o tarea»): es lo que permite a los tests inyectar el reloj vía `createApp` y comprobar el resultado con Supertest. Alternativa descartada: solo función `ejecutarMantenimiento(db, now)`, sin ruta (obliga a los tests de CA2 y CA5 a mezclar HTTP y llamadas directas).
2. **Sin identificación de usuario**: no lleva `X-Usuario-Id` ni cuerpo (es un proceso del sistema, no de un usuario); sin login, fuera de alcance.
3. **Vencimiento** `now >= expiraEn`, igual que `validarDesbloqueo` ([US-7] decisión 3).
4. **Efecto en una transacción** de `better-sqlite3`: `UPDATE reserva SET estado = 'CADUCADA'` para las ids de `reservasACaducar`, y `UPDATE vehiculo SET estado = 'DISPONIBLE' WHERE id = <vehiculo_id> AND estado = 'RESERVADO'`. No toca `estacion_id` (la reserva no lo cambia).
5. **Respuesta** `200 { "reservasCaducadas": string[] }` con los ids, en orden de `creada_en` ascendente.

## Interfaz y datos de prueba

### Endpoint

`POST /api/mantenimiento/ejecutar`. Sin cuerpo y sin cabecera. Se monta con `app.use('/api', mantenimientoRouter(db, now))` en `createApp`.

- 200: `{ "reservasCaducadas": string[] }` (ids de las Reservas pasadas a `CADUCADA`; `[]` si ninguna).

### Funciones puras

`apps/api/src/domain/reservas.ts` (sin BD):

```ts
export function reservasACaducar(
  reservas: { id: string; estado: 'ACTIVA' | 'CONSUMIDA' | 'CADUCADA'; expiraEn: Date }[],
  now: Date,
): string[]; // ids de las reservas ACTIVA con now >= expiraEn, en el orden recibido
```

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('<hora>'))` con `openDb(':memory:')` y `seed(db)`. Todas las peticiones de usuario llevan `X-Usuario-Id`; las de mantenimiento no. P-002 está `DISPONIBLE` en `ST-01` en la semilla.

Filas extra que inserta el test tras `seed(db)`:

- **RES** (igual que en US-6/US-7): `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T1', 'P-002', 'u1', '2026-12-01T08:10:00.000Z', '2026-12-01T08:20:00.000Z', 'ACTIVA')` y `UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = 'P-002'`.
- **CONS**: `INSERT INTO reserva (...)` como RES pero con `estado = 'CONSUMIDA'`; `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'P-002', 'u1', 'ST-01', NULL, '2026-12-01T08:15:00.000Z', NULL, NULL, 'EN_CURSO', 0)` y `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'P-002'`.

| Escenario | Reloj (Madrid) | Filas extra | Peticiones | Resultado |
|---|---|---|---|---|
| CA1 | 09:21 (`08:21Z`) | RES | mantenimiento | 200 `{ reservasCaducadas: ['RES-T1'] }`; `RES-T1` `CADUCADA`; P-002 `DISPONIBLE`, `estacion_id` `ST-01` |
| CA1b | n/a (función pura) | n/a | `reservasACaducar` con `RES-A` (`expiraEn` `08:20:00.000Z`) y `RES-B` (`08:20:00.001Z`), ambas ACTIVA | `now` `08:19:59.999Z` → `[]`; `now` `08:20:00.000Z` → `['RES-A']` |
| CA2 | 09:21 (`08:21Z`) | RES | mantenimiento; u1 desbloquear P-002 | 200 `['RES-T1']`; luego 409 `RESERVA_CADUCADA`; `prestamo` sin filas |
| CA3 | 09:19 (`08:19Z`) | RES | mantenimiento | 200 `[]`; `RES-T1` `ACTIVA`; P-002 `RESERVADO` |
| CA4 | 09:21 (`08:21Z`) | CONS | mantenimiento | 200 `[]`; P-002 `EN_USO`, `estacion_id` NULL; `RES-T1` `CONSUMIDA` |
| CA5 | 09:21 (`08:21Z`) | RES | u2 reservar P-002 (409 `VEHICULO_NO_DISPONIBLE`); mantenimiento (200); u2 reservar P-002 | 201 (`vehiculoId` P-002, `usuarioId` u2, `estado` ACTIVA); P-002 `RESERVADO`; `RES-T1` `CADUCADA` |

## Risks / Trade-offs

- [El mantenimiento solo corre cuando alguien llama al endpoint] → E2 R12 lo admite («endpoint o tarea, sin cron externo»); entre ejecuciones, [US-7] ya devuelve `RESERVA_CADUCADA` por reloj y los demás ven `VEHICULO_NO_DISPONIBLE`.
- [Endpoint sin autenticación] → no hay login en el alcance; es un proceso de demo.
