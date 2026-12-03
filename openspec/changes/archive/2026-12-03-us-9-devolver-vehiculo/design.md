# Design

## Context

Cuarta historia de la cadena E2 (US-6 reservar, US-7 desbloquear, US-8 mantenimiento). Reutiliza `prestamo`, `vehiculo`, la cabecera `X-Usuario-Id`, `BusinessError`/`MENSAJES` del router de préstamos y la regla de docks libres de E1 R2. Spec: `specs/devolucion-vehiculo/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** devolver con R7, R8, R9 en funciones puras; finalizar el Prestamo con `minutos` redondeados hacia arriba; dejar el vehículo `DISPONIBLE` en la estación destino.

**Non-Goals:** batería (R11) y exceso (R12) en [US-10]; importe (E3); UI (US-11).

## Decisions

Las ratifica el DEV al aprobar spec y design (salvo donde se cita la épica).

1. **Ruta**: `POST /api/prestamos/:id/devolver`, donde `:id` es el `id` del Prestamo (no el `codigo`). Se añade al `prestamosRouter` existente.
2. **Errores de negocio con HTTP 409** (como US-6 y US-7); la épica admite 409 o 422. Entrada inválida: 422 `VALIDATION_ERROR` (decisión de equipo de la historia).
3. **Orden**: validar cuerpo (zod) → R7 → R8 → R9. Un devolución rechazada no escribe nada.
4. **Docks libres** (R9): `capacidad` menos el número de vehículos con `estacion_id = estacionId` y `estado IN ('DISPONIBLE','RESERVADO','AVERIADO')` (E1 R2). El router lo consulta y pasa `docksLibres` a la función pura.
5. **Éxito, en una transacción**: `UPDATE prestamo SET estado='FINALIZADO', fin=<now ISO>, estacion_destino_id=<estacionId>, minutos=<calcularMinutos>`; `UPDATE vehiculo SET estado='DISPONIBLE', estacion_id=<estacionId>`. `excedido` no se toca (US-10).
6. **`calcularMinutos`**: `Math.ceil((fin - inicio) / 60000)` con `fin >= inicio`; 0 si son iguales.

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver`. Cabecera `X-Usuario-Id: <usuarioId>`. Cuerpo `{ "estacionId": string }`.

- 200: `{ "id": string, "codigo": string, "vehiculoId": string, "usuarioId": string, "estacionOrigenId": string, "estacionDestinoId": string, "inicio": string, "fin": string, "minutos": number, "estado": "FINALIZADO", "excedido": boolean }` (fechas ISO UTC; para CA1: `fin = 2026-12-01T08:50:00.000Z`, equivalente a 09:50 Madrid).
- 409: `{ "code": "NO_ES_TITULAR" | "ESTACION_NO_OPERATIVA" | "ESTACION_LLENA", "message": string }`.
- 422: `{ "code": "VALIDATION_ERROR", "message": string }`.

Se comprueba además `POST /api/vehiculos/B-002/reservar` (existente, [US-6]) con `X-Usuario-Id: u1` en CA9: responde 201.

### Funciones puras

`apps/api/src/domain/prestamos.ts` (sin BD):

```ts
export type CodigoErrorDevolucion = 'NO_ES_TITULAR' | 'ESTACION_NO_OPERATIVA' | 'ESTACION_LLENA';
export function validarDevolucion(i: {
  usuarioId: string;        // quien devuelve
  titularId: string;        // prestamo.usuarioId
  estacion: { activa: boolean } | null; // null si no existe
  docksLibres: number;      // capacidad - presentes (E1 R2); ignorado si estacion es null
}): CodigoErrorDevolucion | null; // primer fallo en orden R7, R8, R9; null si todo cumple
export function calcularMinutos(inicio: Date, fin: Date): number; // ceil de la duración en minutos
```

R7: `usuarioId !== titularId`. R8: `estacion === null || !estacion.activa`. R9: `docksLibres < 1`.

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('<hora>'))` con `openDb(':memory:')` y `seed(db)`. Reloj por defecto `2026-12-01T09:50:00+01:00` (`08:50Z`). Todas las peticiones llevan `X-Usuario-Id`. Semilla usada: B-001 y B-002 `DISPONIBLE` en `ST-01`; `ST-05` (cap. 12, 8 vehículos, activa); `ST-07` (cap. 12, 6 vehículos); `ST-09` inactiva; `ST-99` no existe.

Filas extra que inserta el test tras `seed(db)`:

- **PRE(usuario, inicio)**: `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'B-001', <usuario>, 'ST-01', NULL, <inicio>, NULL, NULL, 'EN_CURSO', 0)` y `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'B-001'`. Por defecto `usuario = 'u1'` e `inicio = '2026-12-01T08:10:00.000Z'` (09:10 Madrid).
- **LLENA**: `INSERT INTO vehiculo (id, tipo, estacion_id, estado, bateria) VALUES (<id>, 'BICI', 'ST-07', 'DISPONIBLE', NULL)` para `<id>` en `B-901` a `B-906` (6 filas; con los 6 de la semilla, ST-07 queda con 12 de 12).

| Escenario | Reloj (Madrid) | Usuario | Filas extra | Petición | Resultado |
|---|---|---|---|---|---|
| CA1 | 09:50 (`08:50Z`) | u1 | PRE(u1, inicio `08:10Z`) | `POST /api/prestamos/PRE-T1/devolver` `{ "estacionId": "ST-05" }` | 200 (campos de la spec); fila `prestamo` FINALIZADO `minutos` 40; B-001 `DISPONIBLE` en `ST-05` |
| CA2 | 09:50:30 (`08:50:30Z`) | u1 | PRE(u1, `08:10:00Z`) | ídem | 200, `minutos` 41 |
| CA2b | n/a | n/a | n/a | `calcularMinutos(new Date('2026-12-01T08:10:00.000Z'), fin)` con `fin` `08:50:00.000Z`, `08:50:00.001Z`, `08:10:00.000Z` | 40, 41, 0 |
| CA3 | 09:50 | u2 | PRE(u1) | ídem | 409 `NO_ES_TITULAR`; PRE-T1 `EN_CURSO`, `fin` NULL; B-001 `EN_USO`, `estacion_id` NULL |
| CA4 | 09:50 | u1 | PRE(u1) | `{ "estacionId": "ST-09" }` | 409 `ESTACION_NO_OPERATIVA`; PRE-T1 `EN_CURSO` |
| CA5 | 09:50 | u1 | PRE(u1) | `{ "estacionId": "ST-99" }` | 409 `ESTACION_NO_OPERATIVA`; PRE-T1 `EN_CURSO` |
| CA6 | 09:50 | u1 | PRE(u1) + LLENA | `{ "estacionId": "ST-07" }` | 409 `ESTACION_LLENA`; PRE-T1 `EN_CURSO`; B-001 `EN_USO`, `estacion_id` NULL |
| CA6b | n/a | n/a | n/a | `validarDevolucion({ usuarioId: 'u1', titularId: 'u1', estacion: { activa: true }, docksLibres })` con 1 y con 0 | `null`; `'ESTACION_LLENA'` |
| CA7 | 09:50 | u2 | PRE(u1) | `{ "estacionId": "ST-09" }` | 409 `NO_ES_TITULAR` |
| CA8 | 22:30 (`21:30Z`) | u1 | PRE(u1, inicio `20:00:00.000Z`) | `{ "estacionId": "ST-05" }` | 200, `estado` FINALIZADO, `minutos` 90 |
| CA9 | 09:50 | u1 | PRE(u1) | devolver en ST-05 (200); después `POST /api/vehiculos/B-002/reservar` | 201 (`vehiculoId` B-002, `usuarioId` u1) |
| CA10 | 09:50 | u1 | PRE(u1) | cuerpo `{}`; después `{ "estacionId": "ST-05" }` | 422 `VALIDATION_ERROR`, PRE-T1 `EN_CURSO`; luego 200 |

Nota CA8: `minutos` = 21:00 a 22:30 Madrid = 90.

## Risks / Trade-offs

- [Un préstamo ya `FINALIZADO` o inexistente no tiene criterio] → sin escenario; el código sigue la convención de US-6/US-7 (404 `NOT_FOUND`). Se anota en el resumen para el DEV.
- [`excedido` y batería no cambian aquí] → los resuelve US-10 sobre esta misma ruta con `modify-spec`.
