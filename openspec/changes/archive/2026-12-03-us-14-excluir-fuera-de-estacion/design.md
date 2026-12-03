# Design

## Context

Modifica `estaciones-disponibilidad` ([US-1], #24), `reserva-vehiculo` ([US-6], #43) y `desbloqueo-vehiculo` ([US-7], #44) por CR1 (C4), historia [US-14] (#69). El estado `FUERA_DE_ESTACION` y `vehiculo.zona_id` ya existen desde [US-13]. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** un `FUERA_DE_ESTACION` no ocupa dock ni cuenta como disponible; reservar y desbloquear lo rechazan con 409 `VEHICULO_NO_DISPONIBLE`.

**Non-Goals:** catálogo ([US-15]), recoger ([US-17]), recargo ([US-16]), ficha de estación (`GET /estaciones/:id`, sin cambios de contrato).

## Qué cambia en el código actual

| Pieza | Hoy | Cambio |
|---|---|---|
| `calcularDisponibilidad` (`domain/estaciones.ts`) | `presentes = estado !== 'EN_USO'`: cuenta `FUERA_DE_ESTACION` como presente. `bicis/patinetesDisponibles` ya exigen `DISPONIBLE`. | `presentes` excluye también `FUERA_DE_ESTACION`. Único cambio de código necesario. |
| `GET /estaciones` (`routes/estaciones.ts`) | `SELECT tipo, estado FROM vehiculo WHERE estacion_id = ?`. Tras [US-13] el fuera de estación tiene `estacion_id = NULL`, así que ya no entra. | Sin cambio (la función pura ya lo defiende aunque `estacion_id` no sea `NULL`). |
| `validarReserva` (`domain/reservas.ts`) | `estado !== 'DISPONIBLE'` → `VEHICULO_NO_DISPONIBLE`. | Sin cambio: ya rechaza `FUERA_DE_ESTACION`. Solo tests. |
| `validarDesbloqueo` (`domain/prestamos.ts`) | Solo acepta `DISPONIBLE` o `RESERVADO` con reserva propia. | Sin cambio: ya rechaza `FUERA_DE_ESTACION`. Solo tests. |

## Interfaz y datos de prueba

### Endpoints (sin cambio de contrato)

- `GET /api/estaciones` → 200, lista con `{ id, nombre, capacidad, bicisDisponibles, patinetesDisponibles, docksLibres, semaforo }`.
- `POST /api/vehiculos/:id/reservar` y `POST /api/vehiculos/:id/desbloquear` (cabecera `X-Usuario-Id`) → 409 `{ "code": "VEHICULO_NO_DISPONIBLE", "message": string }`.

### Función pura

```ts
export function calcularDisponibilidad(
  capacidad: number,
  vehiculos: ReadonlyArray<{ tipo: TipoVehiculo; estado: EstadoVehiculo }>, // EstadoVehiculo incluye 'FUERA_DE_ESTACION'
): { bicisDisponibles: number; patinetesDisponibles: number; docksLibres: number; semaforo: Semaforo };
```

### Datos de partida

Todos los de integración: `createApp(db, () => new Date('2026-12-01T09:10:00+01:00'))` con `openDb(':memory:')` y `seed(db)`. Semilla usada: P-017 patinete en `ST-06` (capacidad 16, 10 bicis y 3 patinetes DISPONIBLE, `docksLibres` 3), batería 20; Z-01 `LIBRE`; u1 sin reserva ni préstamo.

| Escenario | Datos | Petición / llamada | Resultado |
|---|---|---|---|
| [US-14] CA1 (US-1, pura) | `vehiculos` = 3 × `{ tipo: 'BICI', estado: 'DISPONIBLE' }` + `{ tipo: 'PATINETE', estado: 'FUERA_DE_ESTACION' }` | `calcularDisponibilidad(10, vehiculos)` | `docksLibres` 7, `bicisDisponibles` 3, `patinetesDisponibles` 0 (sin código: 6) |
| [US-14] CA2 (US-1, integración) | `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', zona_id='Z-01' WHERE id='P-017'` (conserva `estacion_id='ST-06'`) | `GET /api/estaciones` | ST-06: `patinetesDisponibles` 2, `docksLibres` 4; suma de `patinetesDisponibles` = 19 (sin código: `docksLibres` 3) |
| [US-14] CA3 (US-6) | `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id='Z-01' WHERE id='P-017'` | u1 `POST /api/vehiculos/P-017/reservar` | 409 `VEHICULO_NO_DISPONIBLE`, `message` no vacío; `reserva` sin filas; P-017 `FUERA_DE_ESTACION` |
| [US-14] CA4 (US-7) | igual que CA3 | u1 `POST /api/vehiculos/P-017/desbloquear` | 409 `VEHICULO_NO_DISPONIBLE`, `message` no vacío; `prestamo` sin filas; P-017 `FUERA_DE_ESTACION` |

## Excepción a "fallan antes del código" (Puerta 2)

**CA3 y CA4 son tests de regresión: pasan sin código por decisión de la persona (Puerta 2).** El código actual ya responde 409 `VEHICULO_NO_DISPONIBLE` a todo estado distinto de `DISPONIBLE`; los tests protegen la regla C4 ante cambios futuros. `test-creator` y `code-reviewer` deben admitirlos como excepción: no exigir que fallen en rojo ni marcarlo como defecto. CA1 y CA2 sí deben fallar antes del código.
