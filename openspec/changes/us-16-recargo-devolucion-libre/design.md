# Design

## Context

Épica CR1 (`docs/epicas/CR1.md`, regla C5), historia [US-16] (issue #58). E3 R1-R3 ya están en main (`tarifa-prestamo`, US-19/20/21) y la devolución libre también (`devolucion-vehiculo`, US-13). Hoy `apps/api/src/routes/prestamos.ts` tiene `const recargoCent = 0`.

## Goals / Non-Goals

**Goals:** `recargoCent = 100` en devolución libre exitosa; recargo fuera de bono y de tope.

**Non-Goals:** recargo por exceso (US-22), `totalCent` (ver pregunta abierta), UI (US-25), errores o columnas nuevos.

## Decisions

- **Spec:** `modify-spec` sobre `tarifa-prestamo`, solo ADDED "Recargo de la devolución libre (C5)". No se duplica nada de R1-R3; R1 dice "En esta historia `recargoCent` = 0" (contexto histórico de US-19): sigue cierto para devolución en estación.
- **Orden de validación y cálculo (explícito):** zod y existencia (como hoy) → validaciones de `devolucion-vehiculo` sin cambios (`NO_ES_TITULAR` → `DEVOLUCION_LIBRE_NO_PERMITIDA` → `ZONA_PROHIBIDA` → `DEVOLUCION_LIBRE_BLOQUEADA` / en estación `ESTACION_NO_OPERATIVA` → `ESTACION_LLENA`) → `minutos` → bono → `importeCent = aplicarTope(calcularImporte(...), totalPagadoDia(...))` → `recargoCent = recargoDevolucionLibre(zonaId !== null)` → transacción de `UPDATE`. El recargo no entra en `calcularImporte` ni en `totalPagadoDia`; `totalPagadoDia` ya suma solo `importe_cent`.
- **Qué ya se cumple hoy (lección US-13/US-19):** `importeCent` de CA1-CA4 ya sale bien con el código actual (tarifa, bono y tope en main). Lo único rojo es `recargoCent = 100` en CA1, CA2, CA3 y el control de CA4/CA5. CA4 (recargo 0 en estación) y la primera mitad de CA5 (409 `ZONA_PROHIBIDA`, fila EN_CURSO) pasan sin código: por eso cada uno lleva un control en el mismo escenario que falla en rojo (devolución libre de u5 / segunda petición a Z-01 con `recargoCent = 100`). CA3 y CA2 de importes también pasan hoy; lo que los hace rojos es el `recargoCent = 100`.
- **Interacción con US-22 (recargo por exceso, #63, no está en main ni hay change abierto):** CR1 C5 dice `recargoCent += 100` y E3 R4 `+500`; E3 dice "0 o 500" pero CR1 manda: con ambos, `recargoCent = 500 + 100`. US-22 debe sumar su término a la misma expresión (`recargoCent = recargoExceso + recargoDevolucionLibre(...)`); esta historia no lo implementa ni lo verifica. Ningún escenario de US-16 usa `excedido = true` (los viajes son de 10 min). El recargo sigue fuera del tope y del bono en ambas.
- **Recargo de fila rechazada:** no se escribe nada; la fila queda con `recargo_cent` NULL (el issue dice "0": NULL = sin cobrar, como `importe_cent` en EN_CURSO; ver glosario).

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver` (existente), cabecera `X-Usuario-Id`, cuerpo `{ "estacionId": "ST-05" }` o `{ "zonaId": "Z-01" }`. 200: Prestamo con `importeCent`, `recargoCent` (0 o 100 en esta historia) y `bonoAplicado`. 409 `ZONA_PROHIBIDA` sin cambios. Sin endpoints ni códigos nuevos.

### Funciones puras (`apps/api/src/domain/tarifas.ts`)

```ts
export const RECARGO_LIBRE_CENT = 100;
export function recargoDevolucionLibre(esLibre: boolean): number; // esLibre ? 100 : 0
```

La ruta pasa `zonaId !== null` (el reloj no interviene en el recargo; `now` solo entra por `minutos`, bono y tope).

### Datos de partida

`createApp(db, () => new Date('2026-12-01T09:50:00+01:00'))` (`08:50Z`), `openDb(':memory:')`, `seed(db)`: P-017 (batería 20, `ST-06`), P-001 (`ST-01`, batería 100), `ST-05` (cap. 12, 8 vehículos), Z-01 y Z-03 `LIBRE`, Z-02 `PROHIBIDA`; u1 y u5 sin bono, u2 con `BON-01` `PLUS`. El test inserta tras `seed(db)`:

- **PRE(usuario, vehiculo, origen, inicio)** como en US-13: `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, zona_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', ...)` con `importe_cent`, `recargo_cent`, `bono_aplicado` NULL, y `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = <vehiculo>`. **PRE2** igual con `PRE-T2`/`BC-T002`.
- **PRE-T0** (CA3): FINALIZADA, u1, `vehiculo_id` `B-003`, `estacion_origen_id` `ST-01`, `estacion_destino_id` NULL, `zona_destino_id` `Z-01`, `inicio` `2026-12-01T06:20:00.000Z`, `fin` `2026-12-01T06:30:00.000Z`, `minutos` 10, `excedido` 0, `importe_cent` 500, `recargo_cent` 100, `codigo` `BC-T010`. Cuenta como 1 devolución libre de u1 (límite 3): no bloquea.

| Escenario | Filas extra | Petición | Esperado |
|---|---|---|---|
| CA1 | PRE(u1, P-017, ST-06, `08:40Z`) | u1 `{ "zonaId": "Z-01" }` | 200: `minutos` 10, `importeCent` 200, `recargoCent` 100, `bonoAplicado` null; fila 200/100 |
| CA1b | (sin BD) | `recargoDevolucionLibre(true)`, `(false)` | 100, 0 |
| CA2 | PRE(u2, P-001, ST-01, `08:40Z`) | u2 `{ "zonaId": "Z-03" }` | 200: `importeCent` 100, `recargoCent` 100, `bonoAplicado` `PLUS`; fila 100/100 |
| CA3 | PRE-T0 (arriba) + PRE(u1, P-001, ST-01, `08:40Z`) | u1 `{ "zonaId": "Z-01" }` | 200: `importeCent` 100, `recargoCent` 100 |
| CA4 | PRE(u1, P-017, ST-06, `08:40Z`) + PRE2(u5, P-001, ST-01, `08:40Z`) | u1 `PRE-T1` `{ "estacionId": "ST-05" }`; control u5 `PRE-T2` `{ "zonaId": "Z-01" }` | PRE-T1 200: 200/0, fila `recargo_cent` 0; control 200: 200/100 |
| CA5 | PRE(u1, P-017, ST-06, `08:40Z`) | u1 `{ "zonaId": "Z-02" }`, luego `{ "zonaId": "Z-01" }` | 409 `ZONA_PROHIBIDA`, fila `EN_CURSO` con `recargo_cent` NULL e `importe_cent` NULL; luego 200 con `recargoCent` 100 |

Cifras a mano: patinete 10 min = 50 + 10 x 15 = 200; `PLUS` = 100; CA3: 600 - 500 = 100 (con el recargo de PRE-T0 contado serían 0). Sin UI en esta historia.

## Tests existentes revisados

No hay cambio de esquema ni de `seed(db)`. Los tests de devolución libre existentes (`cr1-us-13`) no comprueban `recargoCent` (solo estado, minutos y vehículo), así que no se rompen; los de `e3-us-19/20/21` devuelven en estación (recargo 0, sin cambios). Si algún test existente hace `toEqual` sobre el Prestamo de una devolución en zona con `recargoCent: 0`, habrá que actualizarlo a 100: revisarlo al implementar.

## Preguntas abiertas

1. `totalCent`: el issue dice "total 300", pero la respuesta no tiene `totalCent` (E3 lo define como `importeCent + recargoCent`; US-22 CA1 lo exige). Opciones: (A) US-16 añade `totalCent` a la respuesta de devolver y suma un `THEN` a CA1/CA2; (B) lo añade US-22 y US-16 comprueba solo `importeCent` y `recargoCent` (estado actual de la spec). Recomendado: B.
2. Recargo de la fila rechazada: `recargo_cent` NULL (spec) o 0 (texto del issue). Recomendado: NULL, sin cambiar esquema.
