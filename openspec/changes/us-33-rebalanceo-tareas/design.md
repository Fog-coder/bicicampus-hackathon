# Design

## Context

Capacidad nueva `rebalanceo-tareas` (CR2 W1-W6 y W10, historia [US-33], issue #92). Reutiliza sin modificarlos: `calcularDisponibilidad` (`apps/api/src/domain/estaciones.ts`) para los docks libres y el horario `[07:00, 22:00)` de `dentroDeHorario` (`apps/api/src/domain/reservas.ts`). El estado `FUERA_DE_ESTACION` y `vehiculo.zona_id` ya existen (US-13/US-14). Motivación en `proposal.md`. El patrón de router con `(db, now)` es el de `routes/mantenimiento.ts`.

## Goals / Non-Goals

**Goals:** tabla `tarea`, funciones puras de las reglas, proceso que las aplica sobre la base y un endpoint para ejecutarlo.

**Non-Goals:** tomar y completar tareas (US-34), KPI del panel (US-35), pantalla (US-36); el formato del `id` de la tarea (libre y único); cron o temporizador (W1 pide reloj inyectable, sin cron externo). W10 para `RETIRAR` y `RECOGER` (alcance explícito: fuera de la historia).

## Decisions

- El proceso lee estaciones activas, vehículos y tareas abiertas, aplica las funciones puras y escribe en una transacción (alta de tareas nuevas y paso a `CANCELADA`). Orden dentro de una ejecución: horario (fuera de horario, `200` sin tocar nada) → cancelar `PENDIENTE` `REPONER`/`RECARGAR` sin condición o de una estación inactiva → crear las que falten (W5 se evalúa contra las abiertas que quedan tras cancelar). No se recalculan `prioridad` ni `cantidad` de una `PENDIENTE`.
- Reservables de una estación: `estado = 'DISPONIBLE'` y (`bateria IS NULL` o `bateria >= 20`), con `estacion_id` de la estación (decisión Q12). No se reutiliza `evaluarReserva`.
- `RECARGAR`: `estacion_id` = estación del patinete, `cantidad` NULL. `RECOGER`: `estacion_id` NULL, `cantidad` NULL (Q14).
- Desempate de `ordenarCola` por `id` ascendente (Q16).
- Umbrales con enteros para evitar errores de coma flotante: `reservables * 4 < capacidad`, `docksLibres * 10 < capacidad`, `Math.ceil(capacidad / 2)`, `Math.ceil(capacidad / 4)`.
- Mensajes y formato del `id` de tarea: libres.

## Risks / Trade-offs

- Los escenarios de generación y cancelación leen la tabla `tarea` directamente; solo CA17c usa `GET /api/tareas`.

## Interfaz y datos de prueba

### Esquema (`apps/api/src/schema.sql`, `CREATE TABLE IF NOT EXISTS`)

```sql
tarea(id TEXT PRIMARY KEY,
      tipo TEXT NOT NULL CHECK (tipo IN ('REPONER','RETIRAR','RECOGER','RECARGAR')),
      estacion_id TEXT REFERENCES estacion(id),
      vehiculo_id TEXT REFERENCES vehiculo(id),
      cantidad INTEGER,
      prioridad TEXT NOT NULL CHECK (prioridad IN ('ALTA','MEDIA','BAJA')),
      estado TEXT NOT NULL CHECK (estado IN ('PENDIENTE','ASIGNADA','HECHA','CANCELADA')),
      asignada_a TEXT REFERENCES usuario(id),
      creada_en TEXT NOT NULL,      -- ISO UTC
      hecha_en TEXT)                -- ISO UTC, NULL hasta completar
```

### Endpoints

- `POST /api/rebalanceo/ejecutar`: sin cabecera `X-Usuario-Id` ni cuerpo (como `POST /api/mantenimiento/ejecutar`). Responde 200 con un cuerpo JSON cuyo contenido no comprueban los tests; también 200 fuera de horario. La hora sale de `now()`.
- `GET /api/tareas`: cabecera `X-Usuario-Id`. `OPERARIO` (u4) y `GESTOR` (u5): 200 con un array de `{ id, tipo, estacionId, vehiculoId, cantidad, prioridad, estado, asignadaA, creadaEn, hechaEn }` con las tareas `PENDIENTE` y `ASIGNADA`, ordenado con `ordenarCola`. `USUARIO` (u1): 409 `{ code: "ROL_NO_AUTORIZADO", message }`.

### Funciones puras (`apps/api/src/domain/rebalanceo.ts`)

```ts
export type PrioridadTarea = 'ALTA' | 'MEDIA' | 'BAJA';

export function evaluarReponer(capacidad: number, reservables: number):
  { cantidad: number; prioridad: 'ALTA' | 'MEDIA' } | null;
export function evaluarRetirar(capacidad: number, docksLibres: number):
  { cantidad: number; prioridad: 'ALTA' | 'MEDIA' } | null;
export function necesitaRecarga(bateria: number): boolean;   // bateria < 20
export function ordenarCola<T extends { id: string; prioridad: PrioridadTarea; creadaEn: Date }>(
  tareas: ReadonlyArray<T>): T[];                            // copia ordenada; no muta la entrada; desempate por id asc
```

`evaluarReponer` y `evaluarRetirar` devuelven `null` si no hay tarea. No usan reloj; el reloj (`now: Date`) y el horario los aplica el proceso con `dentroDeHorario(now)`. Usadas en CA1b, CA3b, CA4b, CA6b, CA9b, CA17 y CA17b.

### Datos de partida (sobre `seed(db)`; reloj fijo salvo que se diga otra cosa: `new Date('2026-12-01T09:00:00+01:00')`, 09:00 Madrid = `08:00:00.000Z`)

Reparto de la semilla que usan las filas: ST-02 tiene B-011 a B-018 y P-005 a P-007 (11 presentes, capacidad 14); ST-04 tiene 9 presentes (capacidad 12); ST-07 tiene B-051 a B-055 y P-018 (batería 19); ST-08 tiene B-056 a B-060 (B-060 `AVERIADO`), P-019 (10) y P-020 (5); P-017 (batería 20) está en ST-06. Con la semilla sola, el proceso crea exactamente 3 `RECARGAR` (P-018, P-019, P-020) y ninguna tarea más.

Las filas se aplican con `UPDATE`/`INSERT` tras `seed(db)`:

- `ST07_2` (CA1, CA11, CA12, CA13, CA14, CA15, CA18): `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-053','B-054','B-055')` y `UPDATE vehiculo SET estacion_id = 'ST-04' WHERE id = 'P-018'`. ST-07 queda con B-051 y B-052 (2 presentes, 2 reservables); ST-04 queda con 10 presentes (sin efecto sobre sus tareas). Crea además 3 `RECARGAR` (P-018 en ST-04, P-019, P-020).
- `ST07_0` (CA2): `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-051','B-052','B-053','B-054','B-055')` y `UPDATE vehiculo SET estacion_id = 'ST-04' WHERE id = 'P-018'`. ST-07 queda vacía (0 reservables).
- `ST07_3` (CA3): `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-054','B-055')` y `UPDATE vehiculo SET estacion_id = 'ST-04' WHERE id = 'P-018'`. ST-07 queda con B-051, B-052 y B-053 (3 reservables de 12).
- `ST02_3` (CA4): `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-011','B-012','B-013','B-014','B-015','B-016','B-017','B-018')`. ST-02 queda con P-005 (84), P-006 (80) y P-007 (76): 3 reservables de 14.
- `ST02_13` (CA5): insertar en `vehiculo` B-901 y B-902 (`tipo` `BICI`, `estacion_id` `ST-02`, `estado` `DISPONIBLE`, `bateria` NULL). ST-02: 13 presentes, 1 dock libre.
- `ST02_14` (CA6): las dos filas de `ST02_13` más B-903 (mismos valores). ST-02: 14 presentes, 0 docks libres.
- `FUERA_P17_P18` (CA8): `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01' WHERE id IN ('P-017','P-018')`.
- `RECARGA_NO_DISP` (CA10): `UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = 'P-019'` y `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'P-020'`.
- `TAREA_REPONER_ASIGNADA` (CA12, CA19): insertar en `tarea` `id` `T-901`, `tipo` `REPONER`, `estacion_id` `ST-07`, `vehiculo_id` NULL, `cantidad` 4, `prioridad` `MEDIA`, `estado` `ASIGNADA`, `asignada_a` `u4`, `creada_en` `2026-12-01T07:30:00.000Z`, `hecha_en` NULL.
- `TAREA_REPONER_HECHA` (CA13): como `T-901` anterior pero `estado` `HECHA` y `hecha_en` `2026-12-01T07:45:00.000Z`.
- `TAREA_RETIRAR_ASIGNADA` (CA23): insertar en `tarea` `id` `T-902`, `tipo` `RETIRAR`, `estacion_id` `ST-02`, `vehiculo_id` NULL, `cantidad` 4, `prioridad` `ALTA`, `estado` `ASIGNADA`, `asignada_a` `u4`, `creada_en` `2026-12-01T07:30:00.000Z`, `hecha_en` NULL.
- `TAREA_RECOGER_ASIGNADA` (CA25): insertar en `tarea` `id` `T-903`, `tipo` `RECOGER`, `estacion_id` NULL, `vehiculo_id` `P-017`, `cantidad` NULL, `prioridad` `BAJA`, `estado` `ASIGNADA`, `asignada_a` `u4`, `creada_en` `2026-12-01T07:30:00.000Z`, `hecha_en` NULL.
- CA22 y CA23 usan `ST02_14`; CA24 y CA25 usan `FUERA_P17_P18` (con ambas, P-019 y P-020 siguen en ST-08 y generan 2 `RECARGAR`; con `ST02_14` P-018 sigue en ST-07 y se generan 3).
- CA16b: `UPDATE estacion SET activa = 0 WHERE id = 'ST-08'` antes de la primera ejecución y `UPDATE estacion SET activa = 1 WHERE id = 'ST-08'` entre la primera y la segunda (sobre la semilla, sin más cambios).
- CA14: el reloj se cambia entre ejecuciones: 06:59 = `2026-12-01T05:59:00.000Z`, 22:00 = `2026-12-01T21:00:00.000Z`, 22:30 = `2026-12-01T21:30:00.000Z`, 07:00 = `2026-12-01T06:00:00.000Z`. CA14b: 22:30 y luego 09:30. CA15: 07:00 = `2026-12-01T06:00:00.000Z`. CA14b, CA18, CA18b, CA19, CA20, CA21: la ejecución posterior a las 09:30 = `2026-12-01T08:30:00.000Z` (el test usa un reloj mutable).
- CA16: `UPDATE estacion SET activa = 1 WHERE id = 'ST-09'` entre la primera y la segunda ejecución. CA21: `UPDATE estacion SET activa = 0 WHERE id IN ('ST-07','ST-08')` entre ejecuciones. CA18b: `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-051','B-052')` entre ejecuciones.
- CA17 / CA17b / CA17c: tareas `T-A` a `T-D` (tabla del escenario; CA17b usa `T-C` y `T-E`). En CA17c se insertan en `tarea` con `estado` `PENDIENTE`, `asignada_a` NULL, `hecha_en` NULL, `cantidad` 4 en `T-D`, 3 en `T-C`, NULL en `T-A` y `T-B`, y `estacion_id`/`vehiculo_id` según el escenario (T-A: `vehiculo_id` P-018; T-B: P-020; T-C: `estacion_id` ST-02; T-D: ST-07), más `T-F`: `tipo` `RECARGAR`, `vehiculo_id` P-019, `prioridad` `ALTA`, `estado` `HECHA`, `creada_en` `2026-12-01T06:00:00.000Z`, `hecha_en` `2026-12-01T06:30:00.000Z`. `creada_en` de T-A a T-D: los `creadaEn` del escenario CA17.
- CA7, CA9, CA19 y CA20 usan la semilla sin cambios (CA19 con la fila `TAREA_REPONER_ASIGNADA`).
- Usuarios de la semilla: u1 `USUARIO`, u4 `OPERARIO`, u5 `GESTOR`. Cómo montar la app lo dice la skill `write-tests`.
