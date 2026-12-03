# Design

## Context

Modifica la capacidad `devolucion-vehiculo` ([US-9], issue #46) por CR1 (C2, C3, C6). Reutiliza `prestamo`, `vehiculo`, `zona` ([US-12]), `X-Usuario-Id` y el router de préstamos. Spec: `specs/devolucion-vehiculo/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** devolver un patinete con `{ zonaId }`; rechazos `DEVOLUCION_LIBRE_NO_PERMITIDA`, `ZONA_PROHIBIDA`, `DEVOLUCION_LIBRE_BLOQUEADA` en funciones puras con el orden del CR; ventana móvil de 7×24 h.

**Non-Goals:** recargo (US-16, aplazada); que `FUERA_DE_ESTACION` no cuente en docks/disponibles/reserva/desbloqueo (US-14); catálogo (US-15); recoger (US-17); importe (E3).

## Decisions

Decisiones de la Puerta 1 de CR1: ventana móvil de 7×24 h hasta `now` sobre préstamos `FINALIZADO` con zona.

1. **Modelo de datos** (`schema.sql`, `CREATE TABLE IF NOT EXISTS`): `vehiculo.estado` admite `'FUERA_DE_ESTACION'` en su CHECK; nueva columna `vehiculo.zona_id TEXT REFERENCES zona(id)` (NULL salvo `FUERA_DE_ESTACION`); nueva columna `prestamo.zona_destino_id TEXT REFERENCES zona(id)` (NULL en devoluciones en estación). Si US-14 ya los añadió, no se duplican. Una BD `bicicampus.db` preexistente no se migra (borrarla).
2. **Respuesta 200 en zona**: misma forma de Prestamo que en estación, con `estacionDestinoId = null`. No se añade `zonaDestinoId` a la API (el CR no lo pide); la zona se verifica en BD.
3. **Orden**: zod (cuerpo con exactamente uno de `estacionId` o `zonaId`, no vacío; `{}` o ambos → 422 `VALIDATION_ERROR`) → préstamo existente (404 `NOT_FOUND`, como hoy) → si hay `zonaId`, la zona existe (`SELECT tipo FROM zona WHERE id = ?`; si no, 422 `VALIDATION_ERROR`) → rama estación (R7, R8, R9, sin cambios) o rama zona (`validarDevolucionLibre`). Toda validación de cuerpo va antes de cualquier regla de negocio, incluida `NO_ES_TITULAR`.
4. **Recuento**: `SELECT fin FROM prestamo WHERE usuario_id = ? AND estado = 'FINALIZADO' AND zona_destino_id IS NOT NULL` → `contarDevolucionesLibres(fines, now)`.
5. **Éxito en zona, en una transacción**: `UPDATE prestamo SET estado='FINALIZADO', fin, minutos, estacion_destino_id=NULL, zona_destino_id=<zonaId>, excedido`; `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id=<zonaId>, bateria`.

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver`. Cabecera `X-Usuario-Id`. Cuerpo `{ "estacionId": string }` o `{ "zonaId": string }`.

- 200 (zona): `{ id, codigo, vehiculoId, usuarioId, estacionOrigenId, estacionDestinoId: null, inicio, fin, minutos, estado: "FINALIZADO", excedido }` (fechas ISO UTC).
- 409: `{ "code": "NO_ES_TITULAR" | "DEVOLUCION_LIBRE_NO_PERMITIDA" | "ZONA_PROHIBIDA" | "DEVOLUCION_LIBRE_BLOQUEADA" | "ESTACION_NO_OPERATIVA" | "ESTACION_LLENA", "message": string }`.
- 422: `{ "code": "VALIDATION_ERROR", "message": string }`.

### Funciones puras

`apps/api/src/domain/prestamos.ts` (sin BD, junto a `validarDevolucion` que no cambia):

```ts
export type CodigoErrorDevolucionLibre =
  | 'NO_ES_TITULAR' | 'DEVOLUCION_LIBRE_NO_PERMITIDA' | 'ZONA_PROHIBIDA' | 'DEVOLUCION_LIBRE_BLOQUEADA';
export function validarDevolucionLibre(i: {
  usuarioId: string;                 // quien devuelve
  titularId: string;                 // prestamo.usuarioId
  tipo: 'BICI' | 'PATINETE';         // tipo del vehículo
  zona: { tipo: 'LIBRE' | 'PROHIBIDA' };
  devolucionesLibresEnVentana: number;
}): CodigoErrorDevolucionLibre | null; // orden: titular, tipo (BICI), zona PROHIBIDA, recuento >= 3
export function contarDevolucionesLibres(fines: Date[], now: Date): number;
// cuenta fines con fin <= now y now - fin < 7*24*3600*1000 ms
```

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('2026-12-01T09:50:00+01:00'))` (`08:50Z`) con `openDb(':memory:')` y `seed(db)`. Semilla usada: B-001 en `ST-01`; P-001 (`ST-01`); P-017 (batería 20, `ST-06`); `ST-05` (cap. 12, 8 vehículos, activa); Z-01 y Z-03 `LIBRE`, Z-02 `PROHIBIDA`; u1, u2 USUARIO.

Filas extra que inserta el test tras `seed(db)`:

- **PRE(usuario, vehiculo, origen, inicio)**: `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, zona_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', <vehiculo>, <usuario>, <origen>, NULL, NULL, <inicio>, NULL, NULL, 'EN_CURSO', 0)` y `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = <vehiculo>`. PRE por defecto (CA11): `PRE(u1, B-001, ST-01, '2026-12-01T08:10:00.000Z')`. **PRE2** igual con `id 'PRE-T2'`, `codigo 'BC-T002'`.
- **LIBRES(u, n)**: n filas (i = 1..n) `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, zona_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('LIB-T<i>', 'BC-L00<i>', 'P-002', <u>, 'ST-01', NULL, 'Z-01', <fin_i − 10 min>, <fin_i>, 10, 'FINALIZADO', 0)` con `fin_i` = `2026-11-28T10:00:00.000Z`, `2026-11-29T10:00:00.000Z`, `2026-11-30T10:00:00.000Z` (todas dentro de 7 días antes de `now`). **LIBRES_ANTIGUAS(u, n)**: igual con `fin_i` = `2026-11-23T10:00:00.000Z` (`inicio` `09:50:00.000Z`), `id` `LIB-T<i>`.

| Escenario | Usuario | Filas extra | Petición | Resultado |
|---|---|---|---|---|
| CA1 | u1 | PRE(u1, P-017, ST-06, `08:40Z`) | `{ "zonaId": "Z-01" }` | 200 (campos de la spec); PRE-T1 FINALIZADO, `zona_destino_id` Z-01; P-017 `FUERA_DE_ESTACION`, `zona_id` Z-01, `bateria` 17 |
| CA2 | u1 | PRE(u1, B-001, ST-01, `08:10Z`) | `{ "zonaId": "Z-01" }`; control `{ "estacionId": "ST-05" }` | 409 `DEVOLUCION_LIBRE_NO_PERMITIDA`; PRE-T1 `EN_CURSO`, B-001 `EN_USO`; control 200 |
| CA3 | u1 | PRE(u1, P-017, ST-06, `08:40Z`) | `{ "zonaId": "Z-02" }`; control Z-01 | 409 `ZONA_PROHIBIDA`; `EN_CURSO`, P-017 `EN_USO`; control 200 |
| CA4 | u2 | LIBRES(u2, 2) + PRE(u2, P-001, ST-01, `08:40Z`) | `{ "zonaId": "Z-03" }` | 200; P-001 `FUERA_DE_ESTACION`, `zona_id` Z-03 |
| CA5 | u2 | LIBRES(u2, 3) + PRE(u2, P-001, …) | Z-03; control `{ "estacionId": "ST-05" }` | 409 `DEVOLUCION_LIBRE_BLOQUEADA`; `EN_CURSO`, P-001 `EN_USO`; control 200 |
| CA6 | u2 | LIBRES_ANTIGUAS(u2, 3) + PRE(u2, P-001, …) | Z-03 | 200; P-001 `FUERA_DE_ESTACION` |
| CA6b | n/a | n/a | `contarDevolucionesLibres(fines, new Date('2026-12-01T08:50:00.000Z'))`; `validarDevolucionLibre(...)` | 2; `null` / `'DEVOLUCION_LIBRE_BLOQUEADA'` |
| CA7 | u2 | PRE(u1, P-001, ST-01, `08:40Z`) | u2 Z-02; control u1 Z-01 | 409 `NO_ES_TITULAR`; `EN_CURSO`; control 200 |
| CA8 | u2 | LIBRES(u2, 3) + PRE(u2, B-001, ST-01, `08:10Z`) | Z-02 | 409 `DEVOLUCION_LIBRE_NO_PERMITIDA` |
| CA9 | u2 | LIBRES(u2, 3) + PRE(u2, P-001, …) | Z-02; control Z-03 | 409 `ZONA_PROHIBIDA`; control 409 `DEVOLUCION_LIBRE_BLOQUEADA` |
| CA9b | n/a | n/a | `validarDevolucionLibre` (4 combinaciones de la spec) | `'DEVOLUCION_LIBRE_NO_PERMITIDA'`, `'ZONA_PROHIBIDA'`, `'DEVOLUCION_LIBRE_BLOQUEADA'`, `'NO_ES_TITULAR'` |
| CA10 | u2 | LIBRES(u2, 2) + PRE(u2, P-017, ST-06, `08:40Z`); tras la 1ª petición, PRE2(u2, P-001, ST-01, `08:40Z`) | 1ª `PRE-T1` `{ "estacionId": "ST-05" }`; 2ª `PRE-T2` `{ "zonaId": "Z-03" }` | 200 (P-017 `DISPONIBLE` en ST-05, `zona_id` NULL, batería 17); 200 |
| CA11 | u1 | PRE por defecto | `{}`; control `{ "estacionId": "ST-05" }` | 422 `VALIDATION_ERROR`, `EN_CURSO`; control 200 |
| CA12 | u1, u2 | PRE(u1, P-017, ST-06, `08:40Z`); "Z-99" no existe (no se inserta) | u1 `{ "zonaId": "Z-99" }`; u2 igual; control u1 Z-01 | 422 `VALIDATION_ERROR` en ambas (u2 no recibe `NO_ES_TITULAR`); `EN_CURSO`, P-017 `EN_USO`; control 200 |
| CA13 | u1, u2 | PRE(u1, P-017, ST-06, `08:40Z`) | u1 `{ "estacionId": "ST-05", "zonaId": "Z-01" }`; u2 igual; control u1 `{ "estacionId": "ST-05" }` | 422 `VALIDATION_ERROR` en ambas; `EN_CURSO`, P-017 `EN_USO`; control 200 |

Nota PRE con P-017: la `inicio` `08:40Z` da `minutos = 10` y batería 20 − ⌊10/3⌋ = 17. Con P-001 la batería es 100 (semilla).

## Risks / Trade-offs

- US-9 CA10: el comportamiento observable de `{}` (422 + control 200) no cambia; el test existente `[US-9] CA10` se sustituye por `[US-13] CA11` (nombre e id).
- El límite exacto de 7×24 h (`now − fin = 168 h`) cuenta como fuera de la ventana por la definición estricta `< 7×24 h`; ningún escenario lo comprueba.
