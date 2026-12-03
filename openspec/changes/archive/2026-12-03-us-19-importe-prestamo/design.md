# Design

## Context

Épica E3 (`docs/epicas/E3.md`), historia [US-19] (issue #60). Parte de la devolución de US-9/US-10 (`devolucion-vehiculo`): `minutos` ya viene redondeado hacia arriba (`calcularMinutos`). Esta historia solo añade la tarifa estándar; bono, tope y recargo llegan en US-20..US-22 y modificarán `calcularImporteBase`/el flujo de devolución.

## Goals / Non-Goals

**Goals:** importe estándar en céntimos al devolver, guardado y devuelto.

**Non-Goals:** bono, tope diario, recargo, bloqueo, contratar bono y "Mi cuenta" (incluido el historial, que es de US-25).

## Decisions

- La tarifa es una función pura sin reloj (`calcularImporteBase`), porque solo depende del tipo y de `minutos`; el reloj ya interviene al calcular `minutos`.
- Columnas nuevas en `prestamo` (`importe_cent INTEGER`, `recargo_cent INTEGER`, `bono_aplicado TEXT`), sin migraciones (`CREATE TABLE IF NOT EXISTS` + datos de demo, decisión del equipo). Para préstamos sin devolver quedan a `NULL`.

## Risks / Trade-offs

- [Ya existe `apps/api/data/bicicampus.db` local con la tabla sin las columnas] -> borrar la base de desarrollo y volver a `npm run seed`.

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver` (existente, spec `devolucion-vehiculo`), cabecera `X-Usuario-Id`, cuerpo `{ "estacionId": "ST-05" }`. Respuesta 200: el Prestamo de la spec `devolucion-vehiculo` más `importeCent: number`, `recargoCent: number`, `bonoAplicado: "BASICO" | "PLUS" | null`. No hay endpoints nuevos en esta historia.

### Función pura

`apps/api/src/domain/tarifas.ts`:

```ts
export function calcularImporteBase(tipo: 'BICI' | 'PATINETE', minutos: number): number; // céntimos
```

### Datos de partida (escenarios CA1..CA5)

Sobre `seed(db)`, el test inserta la fila PRE-T1 y pone el vehículo en `EN_USO` con `estacion_id = NULL`. Reloj fijo `2026-12-01T08:50:00.000Z` (09:50 Madrid, UTC+1). `fin` = reloj.

Fila `prestamo` PRE-T1 común: `id = 'PRE-T1'`, `codigo = 'BC-T001'`, `usuario_id = 'u1'`, `estacion_origen_id = 'ST-01'`, `estacion_destino_id = NULL`, `fin = NULL`, `minutos = NULL`, `estado = 'EN_CURSO'`, `excedido = 0`, `importe_cent`/`recargo_cent`/`bono_aplicado` = `NULL`.

| Escenario | `vehiculo_id` | `inicio` | minutos | importe esperado |
|---|---|---|---|---|
| CA1 | B-001 | `2026-12-01T08:20:00.000Z` | 30 | 0 |
| CA2 | B-001 | `2026-12-01T08:19:00.000Z` | 31 | 50 |
| CA3 | B-001 | `2026-12-01T08:04:00.000Z` | 46 | 100 |
| CA4 | B-001 | `2026-12-01T08:19:59.000Z` | 31 (30 min 01 s) | 50 |
| CA5 | P-001 | `2026-12-01T08:40:00.000Z` | 10 | 200 |

CA3b y CA5b llaman directamente a `calcularImporteBase`.

No hay UI en esta historia: el historial de "Mi cuenta" con el importe pasa a [US-25] (CA7). `GET /api/prestamos/en-curso` no lleva campos de importe.
