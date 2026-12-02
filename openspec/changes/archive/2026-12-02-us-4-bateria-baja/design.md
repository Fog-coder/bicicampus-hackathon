# Design

## Context

Modifica `GET /api/vehiculos` (US-3, ya implementado). Solo añade campos calculados; no cambia esquema, semilla, filtros ni orden. Spec: `specs/busqueda-vehiculos/spec.md`.

## Decisions

- Decisión de una persona (puerta de US-3): `reservable` y la marca se añaden al vehículo de `GET /api/vehiculos`. Compatible con US-3: sus tests usan `toMatchObject`. La ficha de estación no cambia.
- Los campos son derivados: no se guardan en BD; se calculan al responder con una función pura.
- Nombres: `reservable` viene literal de la épica (E1 R6); `marca` (`"batería baja" | null`) es elección del equipo, confirmada por una persona. Alternativa descartada: `bateriaBaja: boolean`.

## Interfaz y datos de prueba

### Endpoint

`GET /api/vehiculos` (parámetros sin cambios). Cada patinete de la respuesta:

| Campo | Tipo | Valor |
|---|---|---|
| `reservable` | `boolean` | `false` si `bateria < 20`; `true` si `bateria >= 20` |
| `marca` | `string \| null` | `"batería baja"` si `bateria < 20`; `null` en otro caso |

```json
{ "id": "P-018", "tipo": "PATINETE", "estacionId": "ST-07", "estado": "DISPONIBLE", "bateria": 19, "reservable": false, "marca": "batería baja" }
```

Los campos de US-3 (`id`, `tipo`, `estacionId`, `estado`, `bateria`) no cambian.

### Funciones puras

`apps/api/src/domain/vehiculos.ts` (sin BD ni reloj):

```ts
export const UMBRAL_BATERIA_BAJA = 20;
export type ReservaBateria = { reservable: boolean; marca: 'batería baja' | null };
export function evaluarBateria(bateria: number): ReservaBateria;
```

`evaluarBateria(19)` => `{ reservable: false, marca: 'batería baja' }`; `evaluarBateria(20)` => `{ reservable: true, marca: null }`; `evaluarBateria(5)` => `{ reservable: false, marca: 'batería baja' }`. El router aplica la función a cada patinete (`bateria !== null`) y añade el resultado al objeto. Las bicis (`bateria = null`) llevan `reservable = true` y `marca = null` (decisión 1 de abajo; sin escenario en US-4).

### Datos de partida

Todos usan `createApp(openDb(':memory:'))` con `seed(db)`, sin filas extra y sin reloj.

| Escenario | Petición | Resultado sobre la semilla |
|---|---|---|
| [US-4] CA1 | `?tipo=PATINETE&estacionId=ST-07` | solo P-018 (bateria 19): `reservable false`, `marca "batería baja"` |
| [US-4] CA2 | `?tipo=PATINETE&estacionId=ST-06` | P-015, P-016, P-017; P-017 (bateria 20): `reservable true`, `marca null` |
| [US-4] CA3 | `?tipo=PATINETE` | 20 patinetes; P-020 (bateria 5): `reservable false`, `marca "batería baja"` |

## Preguntas resueltas

Sin preguntas abiertas. Decididas por una persona:

1. Bicis: `reservable = true` y `marca = null` (fuera de alcance de los CA).
2. Estado: `reservable` no depende del `estado` en US-4; E2 lo ampliará con el estado mediante modify-spec.
3. Nombres: `reservable` (boolean) y `marca` (`"batería baja" | null`) confirmados.
4. La ficha de estación (`GET /api/estaciones/:id`) queda fuera del alcance de US-4.
