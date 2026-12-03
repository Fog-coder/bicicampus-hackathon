# Design

## Context

Primera historia de CR1 (reglas C1). Reutiliza `usuario` (rol), la cabecera `X-Usuario-Id` y `BusinessError` de US-6. Spec: `specs/zonas/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** tabla `zona` con tres zonas sembradas; listar; crear solo el GESTOR.

**Non-Goals:** editar o borrar zonas; devolución en zona, `FUERA_DE_ESTACION`, recargo, recoger (US-13 a US-17).

## Decisions

Decisiones de la Puerta 1 de CR1: rutas `POST /api/zonas` y `GET /api/zonas`; identificación con `X-Usuario-Id`.

1. Tabla `zona (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('LIBRE','PROHIBIDA')))` en `schema.sql`; semilla con `INSERT OR IGNORE` en `seed(db)`.
2. `GET /api/zonas` no exige cabecera; devuelve las zonas ordenadas por `id`.
3. Error de rol = 409 (convención de errores de negocio del equipo); tipo inválido = 422 (zod).
4. Orden: rol (409) y después cuerpo (422); no hay CA que cruce ambos.
5. El `id` generado es `Z-<NN>` correlativo de dos dígitos (Puerta 2): siguiente al mayor existente; sobre la semilla, `Z-04`.

## Interfaz y datos de prueba

### Endpoints

- `GET /api/zonas` → 200 `[{ "id": string, "nombre": string, "tipo": "LIBRE" | "PROHIBIDA" }]`.
- `POST /api/zonas`. Cabecera `X-Usuario-Id`. Cuerpo `{ "nombre": string, "tipo": "LIBRE" | "PROHIBIDA" }`.
  - 201: `{ "id": string, "nombre": string, "tipo": string }`.
  - 409: `{ "code": "ROL_NO_AUTORIZADO", "message": string }`.
  - 422: `{ "code": "VALIDATION_ERROR", "message": string }`.

### Funciones puras

`apps/api/src/domain/zonas.ts`:

```ts
export function puedeCrearZona(rol: 'USUARIO' | 'OPERARIO' | 'GESTOR'): boolean; // true solo para GESTOR
```

Usada por el router (CA3); sin escenario propio: se verifica a través de la API.

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('2026-12-01T09:50:00+01:00'))` (`08:50Z`) con `openDb(':memory:')` y `seed(db)`. Usuarios semilla: u1 (USUARIO), u5 (GESTOR). Sin filas extra.

| Escenario | Usuario | Petición | Resultado |
|---|---|---|---|
| CA1 | n/a | `GET /api/zonas` | 200, 3 zonas Z-01, Z-02, Z-03 con nombre y tipo de la spec |
| CA2 | u5 | `POST /api/zonas` `{ "nombre": "Plaza Norte", "tipo": "LIBRE" }`; luego `GET /api/zonas` | 201 con `id` "Z-04"; lista de 4 (orden por id), la última Z-04 |
| CA3 | u1 | ídem; `GET /api/zonas`; control: u5 con el mismo cuerpo | 409 `ROL_NO_AUTORIZADO`; 3 zonas; control 201 |
| CA4 | u5 | `{ "nombre": "Plaza Norte", "tipo": "OTRA" }`; `GET /api/zonas`; control: `tipo` "PROHIBIDA" | 422 `VALIDATION_ERROR`; 3 zonas; control 201 |
| CA5 | u5 con `nombre` ""; sin cabecera; `X-Usuario-Id: u99` (cuerpo válido) | las tres 422 `VALIDATION_ERROR`; 3 zonas; control: u5 con "Plaza Norte" 201 |

## Risks / Trade-offs

- CA5 es criterio extra de equipo (no está en el CR); el código sigue US-6.
