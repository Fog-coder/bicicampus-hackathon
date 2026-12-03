# Design

## Context

Modifica `busqueda-vehiculos` ([US-3], #26) por CR1 (C4, C8), historia [US-15] (#70). `FUERA_DE_ESTACION` y `vehiculo.zona_id` ya existen desde [US-13]; un vehículo fuera de estación tiene `estacion_id = NULL`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** catálogo con `zonaId`, fuera de estación visibles, filtro `estado` con validación 422, `soloDisponibles` sin fuera de estación.

**Goals (CA5):** un `FUERA_DE_ESTACION` sale con `reservable = false`; la `marca` sigue solo la batería ([US-4]).

**Non-Goals:** UI, efecto de otros estados sobre `reservable`, recoger ([US-17]), recargo ([US-16]), ficha de estación.

## Qué cambia en el código actual

| Pieza | Hoy | Cambio |
|---|---|---|
| `routes/vehiculos.ts` SELECT | `FROM vehiculo v JOIN estacion e ... WHERE e.activa = 1`: el `JOIN` interno descarta los de `estacion_id = NULL`; no selecciona `zona_id`. | `LEFT JOIN estacion e ... WHERE v.estacion_id IS NULL OR e.activa = 1`; añadir `v.zona_id AS zonaId`. |
| `schemaQuery` (zod) | Sin `estado`; los parámetros desconocidos se ignoran, así que `estado=OTRO` devuelve 200. | `estado: z.enum(['DISPONIBLE','RESERVADO','EN_USO','AVERIADO','FUERA_DE_ESTACION']).optional()`. |
| `Vehiculo` / `FiltrosVehiculos` (`domain/vehiculos.ts`) | Sin `zonaId` ni `estado`. | `Vehiculo.zonaId: string \| null`; `FiltrosVehiculos.estado?: EstadoVehiculo`. |
| `filtrarVehiculos` | `soloDisponibles` ya exige `DISPONIBLE`. | Añadir `.filter(v => filtros.estado === undefined \|\| v.estado === filtros.estado)`. |
| Cálculo de `reservable` (`routes/vehiculos.ts` usa `evaluarBateria(bateria)` de `domain/vehiculos.ts`, que solo mira `bateria < 20`) | P-017 (`bateria` 20) saldría `reservable: true, marca: null`. | Pasar el estado al cálculo: p. ej. `evaluarReserva(bateria, estado)` en `domain/vehiculos.ts` = `evaluarBateria` con `reservable = false` si `estado === 'FUERA_DE_ESTACION'`; la `marca` no cambia. Bicis: `reservable` sigue `true` (no hay bicis fuera de estación). |

## Interfaz y datos de prueba

### Endpoint

`GET /api/vehiculos?tipo&estacionId&estado&soloDisponibles&bateriaMin` → 200, array de `{ id, tipo, estacionId: string | null, estado, bateria: number | null, zonaId: string | null, reservable, marca }`; estado inválido → 422 `{ "code": "VALIDATION_ERROR", "message": string }`.

### Función pura

```ts
export type Vehiculo = { id: string; tipo: TipoVehiculo; estacionId: string | null; estado: EstadoVehiculo; bateria: number | null; zonaId: string | null };
export type FiltrosVehiculos = { tipo?: TipoVehiculo; estacionId?: string; estado?: EstadoVehiculo; soloDisponibles?: boolean; bateriaMin?: number };
export function filtrarVehiculos(vehiculos: ReadonlyArray<Vehiculo>, filtros: FiltrosVehiculos): Vehiculo[];
```

### Datos de partida

Integración: `createApp(db, () => new Date('2026-12-01T09:10:00+01:00'))` con `openDb(':memory:')` y `seed(db)`. Semilla usada: P-017 patinete en `ST-06`, batería 20; P-018 en `ST-07`, batería 19; Z-01 `LIBRE`. "Mover P-017" = `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id='Z-01' WHERE id='P-017'`.

| Escenario | Datos | Petición | Resultado |
|---|---|---|---|
| [US-15] CA1 | mover P-017 | `GET /api/vehiculos?tipo=PATINETE` | 200, 20 patinetes; P-017 `estado` FUERA_DE_ESTACION, `zonaId` "Z-01", `estacionId` null; P-018 `zonaId` null (sin código: 19 patinetes, sin P-017) |
| [US-15] CA2 | mover P-017 | `GET /api/vehiculos?estado=FUERA_DE_ESTACION` | 200, solo P-017 (sin código: 79 vehículos, el filtro se ignora) |
| [US-15] CA3 | mover P-017 | `GET /api/vehiculos?tipo=PATINETE&soloDisponibles=true`; control `GET /api/vehiculos?tipo=PATINETE` | sin P-017, todos `DISPONIBLE`; control: 20 con P-017 |
| [US-15] CA4 | semilla | `GET /api/vehiculos?estado=OTRO` | 422 `VALIDATION_ERROR` (sin código: 200) |
| [US-15] CA5 | mover P-017 (`bateria` 20) | `GET /api/vehiculos?tipo=PATINETE` | 200, 20 patinetes; P-017 `reservable` false, `marca` null; control P-015 (`bateria` 44) `reservable` true, `marca` null; P-018 `reservable` false, `marca` "batería baja" (sin código de CA5: P-017 `reservable` true) |

## Contraste de los CA con el código actual (lección de US-14)

- **CA5: falla antes del código.** Con el `JOIN` actual P-017 ni aparece; y aun tras arreglar CA1, `evaluarBateria(20)` da `reservable: true`, que contradice el `false` exigido. Los controles P-015 y P-018 ya se cumplen hoy; solo P-017 `reservable = false` falla, por eso van en el mismo test.
- **CA1, CA2, CA4: fallan antes del código** (el `JOIN` descarta a P-017, `estado` se ignora, no hay `zonaId`).
- **CA3, parte principal (P-017 no aparece con `soloDisponibles=true`): ya se cumple hoy**, porque el `JOIN` interno descarta a P-017 y además `soloDisponibles` ya exige `DISPONIBLE`. Por eso el escenario incluye el control `GET ?tipo=PATINETE` (20 con P-017), que sí falla sin código. `test-creator` debe incluir ambas comprobaciones en el mismo test; si solo se escribiera la parte principal sería un test de regresión que pasa sin código (excepción que decide la persona en la Puerta 2, como en US-14).
