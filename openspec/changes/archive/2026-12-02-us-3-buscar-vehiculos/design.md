# Design

## Context

Ya existen `schema.sql` (tablas `estacion`, `vehiculo`), `seed(db)`, `domain/estaciones.ts` (tipos `TipoVehiculo`, `EstadoVehiculo`), `routes/estaciones.ts` y `createApp(db, now)`. Esta historia solo añade lectura; no cambia esquema ni semilla. Motivación en proposal.md; comportamiento en `specs/busqueda-vehiculos/spec.md`.

## Goals / Non-Goals

**Goals:** endpoint `GET /api/vehiculos` con contrato fijo; regla de filtrado en función pura.

**Non-Goals:** `reservable` / "batería baja" (pregunta abierta 1), paginación, reloj (la regla no depende del tiempo), cambios en la ficha de US-2.

## Decisions

- Router nuevo `routes/vehiculos.ts` (`vehiculosRouter(db)`), montado en `app.ts` con `app.use('/api', vehiculosRouter(db))`. Alternativa descartada: añadirlo a `estaciones.ts`, que es otro recurso.
- Se reutilizan los tipos de `domain/estaciones.ts`; la forma del vehículo es la de la ficha (US-2).
- Un parámetro inválido da 422 `VALIDATION_ERROR` (decisión del proyecto); `estacionId` desconocido o inactivo da `[]`.

## Interfaz y datos de prueba

### Endpoint

`GET /api/vehiculos`: sin cuerpo de entrada.

| Parámetro | Tipo | Valores válidos | Efecto |
|---|---|---|---|
| `tipo` | string | `BICI`, `PATINETE` | `v.tipo === tipo` |
| `estacionId` | string | cualquiera no vacío | `v.estacionId === estacionId` |
| `soloDisponibles` | string | `true`, `false` | `true` => `estado === 'DISPONIBLE'`; `false`/ausente no filtra |
| `bateriaMin` | string | entero 0-100 (`/^\d+$/` y <= 100) | `v.bateria !== null && v.bateria >= bateriaMin` (excluye bicis aunque sea 0) |

Respuesta 200: array JSON sin envoltorio, ordenado por `id` (`a.id < b.id`), solo vehículos de estaciones activas:

```json
[{ "id": "P-018", "tipo": "PATINETE", "estacionId": "ST-07", "estado": "DISPONIBLE", "bateria": 19 }]
```

`bateria` es `null` en bicis. Sin otros campos (ver pregunta abierta 1 de la spec).

Valor inválido de `tipo`, `soloDisponibles` o `bateriaMin` (p. ej. `tipo=COCHE`, `soloDisponibles=si`, `bateriaMin=101`, `-1`, `20.5`, `abc`, vacío): HTTP 422 `{ "code": "VALIDATION_ERROR", "message": string }`. Parámetros desconocidos: se ignoran. No cubierto por escenarios (sin CA); si el DEV lo confirma, se añade CA a la historia.

### Funciones puras

`apps/api/src/domain/vehiculos.ts` (sin BD ni reloj):

```ts
import type { EstadoVehiculo, TipoVehiculo } from './estaciones.js';
export type Vehiculo = { id: string; tipo: TipoVehiculo; estacionId: string | null; estado: EstadoVehiculo; bateria: number | null };
export type FiltrosVehiculos = { tipo?: TipoVehiculo; estacionId?: string; soloDisponibles?: boolean; bateriaMin?: number };
export function filtrarVehiculos(vehiculos: ReadonlyArray<Vehiculo>, filtros: FiltrosVehiculos): Vehiculo[];
```

Aplica los filtros presentes con Y y devuelve ordenado por `id`. El router carga los vehículos de estaciones con `activa = 1` (JOIN con `estacion`), valida con zod y llama a la función.

### Datos de partida

Todos los escenarios usan `createApp(openDb(':memory:'))` con `seed(db)` (CA8 inserta además B-901; cada test tiene su propia BD); no dependen de la hora (reloj por defecto).

| Escenario | Petición | Resultado sobre la semilla |
|---|---|---|
| [US-3] CA1 | `?tipo=PATINETE` | P-001..P-020 (20) |
| [US-3] CA2 | `?tipo=PATINETE&bateriaMin=20` | P-001..P-017; P-018 (19), P-019 (10), P-020 (5) fuera |
| [US-3] CA3 | `?tipo=BICI&bateriaMin=50` | `[]` |
| [US-3] CA4 | `?bateriaMin=50` | P-001..P-013 (P-013 = 52, P-014 = 48 fuera) |
| [US-3] CA5 | `?estacionId=ST-08` | B-056..B-060, P-019, P-020 (7) |
| [US-3] CA6 | `?estacionId=ST-08&soloDisponibles=true` | 6; sin B-060 (`AVERIADO`) |
| [US-3] CA7 | `?tipo=PATINETE&estacionId=ST-07&bateriaMin=19` | solo P-018 |
| [US-3] CA8 | semilla + insertar `B-901` (`BICI`, `DISPONIBLE`, `bateria` NULL, `estacion_id = 'ST-09'`, activa = false) sobre `openDb(':memory:')`; `?estacionId=ST-09`, sin filtros y `?estacionId=ST-08` | `[]`; sin filtros 80 y sin B-901; control: ST-08 da 7 |
| [US-3] CA9 | sin parámetros | 80; B-001..B-060, P-001..P-020 |

## Risks / Trade-offs

- La forma sin `reservable`/marca puede quedar corta si E1 R6 se asigna a esta historia → pregunta abierta 1.
- Vehículos con `estacion_id = NULL` no se listan (pregunta abierta 2); la semilla no los tiene.
