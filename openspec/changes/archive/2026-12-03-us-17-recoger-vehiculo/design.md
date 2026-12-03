# Design

## Context

Capacidad nueva `recogida-vehiculo` (CR1 C7, [US-17]). El estado `FUERA_DE_ESTACION` y la columna `vehiculo.zona_id` ya existen (US-13/US-14). Las reglas R8/R9 ya están en `validarDevolucion` (`apps/api/src/domain/prestamos.ts`); el rol y el patrón de cabecera `X-Usuario-Id` siguen a `routes/zonas.ts`. Motivación en `proposal.md`.

## Goals / Non-Goals

**Goals:** endpoint de recogida, función pura de validación, sin cambios de esquema.

**Non-Goals:** sin CA, y por tanto fuera de los tests de esta historia: cabecera `X-Usuario-Id` ausente o de usuario inexistente, vehículo inexistente, estación inexistente y el efecto de la recogida sobre `GET /api/estaciones`; además UI, estados distintos de `FUERA_DE_ESTACION`, recargos o préstamos (la recogida no crea ni toca filas `prestamo`).

## Decisions

- La ruta vive en `apps/api/src/routes/vehiculos.ts` (`vehiculosRouter(db)` no necesita reloj) o en un router nuevo montado en `createApp`; lo decide `code-writer`.
- Respuesta 200: el vehículo con la forma del catálogo sin `reservable`/`marca`: `{ id, tipo, estacionId, estado, bateria, zonaId }` (decisión del creador de la spec: la historia solo dice "200"; ver Preguntas abiertas de la spec en el resumen).
- Orden: cabecera/usuario (422) → cuerpo (422) → rol → vehículo (404 si no existe, sin CA) → estado del vehículo → estación → dock.
- Mensajes de error: texto no vacío en castellano, libre.

## Risks / Trade-offs

- Cabecera, vehículo y estación inexistentes no tienen CA: se implementan por coherencia (422 / 404 `NOT_FOUND` / 409 `ESTACION_NO_OPERATIVA`) pero no se testean.

## Interfaz y datos de prueba

### Endpoint

`POST /api/vehiculos/:id/recoger`, cabecera `X-Usuario-Id`, cuerpo `{ "estacionId": string }` (zod, cadena no vacía).

- 200: `{ "id", "tipo", "estacionId", "estado": "DISPONIBLE", "bateria", "zonaId": null }`.
- 409: `{ "code": "ROL_NO_AUTORIZADO" | "VEHICULO_NO_DISPONIBLE" | "ESTACION_NO_OPERATIVA" | "ESTACION_LLENA", "message": string }`.
- 422: `{ "code": "VALIDATION_ERROR", "message": string }`.

Escribe en una transacción: `UPDATE vehiculo SET estado = 'DISPONIBLE', estacion_id = ?, zona_id = NULL WHERE id = ?`. No toca `bateria`. Docks libres: `capacidad` menos `COUNT(*)` de vehículos con `estacion_id = ?` y `estado IN ('DISPONIBLE','RESERVADO','AVERIADO')` (como en la devolución).

### Función pura

En `apps/api/src/domain/recogida.ts`:

```ts
export type CodigoErrorRecogida =
  'ROL_NO_AUTORIZADO' | 'VEHICULO_NO_DISPONIBLE' | 'ESTACION_NO_OPERATIVA' | 'ESTACION_LLENA';

export function validarRecogida(i: {
  rol: 'USUARIO' | 'OPERARIO' | 'GESTOR';
  estadoVehiculo: EstadoVehiculo;             // de domain/estaciones.ts
  estacion: { activa: boolean } | null;       // null si no existe
  docksLibres: number;                        // ignorado si estacion es null
}): CodigoErrorRecogida | null;
```

Orden: rol ≠ OPERARIO → `ROL_NO_AUTORIZADO`; estado ≠ `FUERA_DE_ESTACION` → `VEHICULO_NO_DISPONIBLE`; estación nula o inactiva → `ESTACION_NO_OPERATIVA`; `docksLibres < 1` → `ESTACION_LLENA`; si no, `null`. No usa reloj.

### Datos de partida (sobre `seed(db)`)

- Usuarios: u1 USUARIO, u4 OPERARIO. Estaciones: ST-02 (capacidad 14, 11 vehículos, 3 docks libres), ST-07 (capacidad 12, 6 vehículos), ST-09 (`activa = 0`).
- `UPDATE_FUERA` (CA1, CA2, CA3, CA4, CA5, CA7 y control de CA6): `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01', bateria = 17 WHERE id = 'P-017'`.
- CA3: además 6 filas `vehiculo` (`id` B-901…B-906, `tipo` BICI, `estacion_id` ST-07, `estado` DISPONIBLE, `bateria` NULL) → ST-07 con 12 presentes.
- CA6: sin filas extra: P-017 (semilla `DISPONIBLE` en ST-06, batería 20) y B-060 (semilla `AVERIADO`).
- Reloj: irrelevante (no hay reglas de tiempo); basta cualquier `now` fijo, p. ej. `2026-12-01T09:50:00+01:00`.
