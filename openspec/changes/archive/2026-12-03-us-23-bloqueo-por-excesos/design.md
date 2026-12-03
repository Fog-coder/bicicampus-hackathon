## Context

Historia [US-23] (issue #64) de E3, regla R5. Spec: `specs/bloqueo-usuario/spec.md`. Reutiliza `estaBloqueado` (`apps/api/src/domain/usuarios.ts`, de US-6), que ya usan `routes/reservas.ts` y `routes/prestamos.ts` leyendo `SELECT fin FROM prestamo WHERE usuario_id = ? AND estado = 'FINALIZADO' AND excedido = 1`. No se duplica la regla: se extiende esa función.

## Goals / Non-Goals

**Goals:** devolver el instante de fin del bloqueo (`hasta`) para CA1 y para US-25 (R9); fijar el intervalo `[segundo exceso, segundo exceso + 7 días)`.

**Non-Goals:** UI "Mi cuenta" (US-25; el aviso de exceso, CA5 de la historia, pasó a US-25 CA9), endpoints nuevos, columnas nuevas, tres o más excesos, límite exacto de 30 días.

## Decisions

1. **Capacidad nueva `bloqueo-usuario` (create-spec)**: no hay spec con la regla R5; `desbloqueo-vehiculo` y `reserva-vehiculo` solo la invocan (`USUARIO_BLOQUEADO`) y no cambian de comportamiento, por eso no se usa `modify-spec`.
2. **`calcularBloqueo` nueva, `estaBloqueado` delega**: así reservar y desbloquear siguen usando un solo cálculo.
3. **Instante del exceso = `fin`** del préstamo FINALIZADO excedido (es lo que ya usa el código y lo que dice E3: el bloqueo parte de los préstamos `excedido`). Un préstamo `EN_CURSO` marcado `excedido` por el mantenimiento (US-10) no cuenta hasta que se devuelve.
4. **Cambio de código respecto a hoy**: `estaBloqueado` exige `transcurrido > 0`, es decir, no bloquea en el instante exacto del segundo exceso; la spec exige `transcurrido >= 0` (CA1b). Es el único cambio de comportamiento; ningún test existente depende de ese instante (e2-us-6 usa excesos 25-nov y 30-nov con reloj 1-dic).
5. Ventana de 30 días inclusiva (`reciente − anterior <= 30 × 24 h`, como hoy) y fin del bloqueo exclusivo (`now < segundo + 7 × 24 h`); ninguno de los dos límites de 30 días está en un criterio (fuera de alcance).

## Interfaz y datos de prueba

### Endpoints

Sin endpoints nuevos. CA2 y el control de CA3 usan el existente `POST /api/vehiculos/:id/desbloquear` (cabecera `X-Usuario-Id`, sin cuerpo; 201 con el Prestamo, 409 `{ code, message }`), definido en `openspec/specs/desbloqueo-vehiculo/spec.md`.

### Funciones puras

`apps/api/src/domain/usuarios.ts` (sin BD):

```ts
export type Bloqueo = { bloqueado: boolean; hasta: Date | null };

// excesos = `fin` de los préstamos FINALIZADO con excedido = 1 del usuario (cualquier orden).
// Pares consecutivos (por fecha) separados <= 30 días; el par está activo si
// 0 <= now - segundo < 7 días; hasta = segundo + 7 días del par activo con segundo más reciente.
export function calcularBloqueo(excesos: Date[], now: Date): Bloqueo;

// Misma firma que hoy: calcularBloqueo(excesos, now).bloqueado
export function estaBloqueado(excesos: Date[], now: Date): boolean;
```

Sin bloqueo: `{ bloqueado: false, hasta: null }`. Los tests comparan `hasta` con `toISOString()`.

### Datos de partida

Todos los usuarios y vehículos son de `seed(db)` (sin préstamos en la semilla). Filas extra que inserta el test tras `seed(db)` (columnas `id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido`, `estacion_origen_id` `'ST-01'`, `estacion_destino_id` `'ST-02'`, `minutos` 360, `estado` `'FINALIZADO'`, `excedido` 1):

- **PRE-X1 (CA2)**: `('PRE-X1', 'BC-X001', 'B-020', 'u3', ..., inicio '2026-11-02T03:00:00.000Z', fin '2026-11-02T09:00:00.000Z')`.
- **PRE-X2 (CA2)**: `('PRE-X2', 'BC-X002', 'B-021', 'u3', ..., inicio '2026-11-20T03:00:00.000Z', fin '2026-11-20T09:00:00.000Z')`.
- **PRE-X1 de u1 (control de CA3)**: `('PRE-X1', 'BC-X001', 'B-020', 'u1', ..., inicio '2026-11-25T03:00:00.000Z', fin '2026-11-25T09:00:00.000Z')`.

| Escenario | Reloj / `now` (Madrid) | Entrada | Resultado |
|---|---|---|---|
| CA1 | `2026-11-25T09:00:00.000Z` (25-nov 10:00) | `calcularBloqueo([2026-11-02T09:00Z, 2026-11-20T09:00Z], now)` y con el orden inverso | `{ bloqueado: true, hasta: 2026-11-27T09:00:00.000Z }` ambas |
| CA1b | `2026-11-20T09:00:00.000Z`, `2026-11-27T08:59:59.999Z`, `2026-11-27T09:00:00.000Z` | mismos excesos de CA1 | `true`/`hasta` 27-nov 09:00Z; `true`/`hasta` 27-nov 09:00Z; `false`/`null` |
| CA2 | app con reloj `2026-11-25T09:00:00.000Z` | filas PRE-X1 y PRE-X2 de u3; u3 `POST /api/vehiculos/B-003/desbloquear`; después u2 igual | 409 `USUARIO_BLOQUEADO` (`message` no vacío), `prestamo` con 2 filas, B-003 `DISPONIBLE`; luego 201 (`vehiculoId` B-003, `usuarioId` u2) |
| CA3 | `2026-12-01T08:10:00.000Z` (1-dic 09:10) | `[2026-11-25T09:00Z]`; contraste `[2026-11-25T09:00Z, 2026-11-30T09:00Z]`; control API: fila PRE-X1 de u1, u1 desbloquea B-001 | `false`/`null`; `true`/`hasta` `2026-12-07T09:00:00.000Z`; 201 (`vehiculoId` B-001, `usuarioId` u1, `estado` EN_CURSO) |
| CA4 | `2026-12-01T10:00:00.000Z` (1-dic 11:00) | `[2026-10-01T08:00Z, 2026-12-01T09:00Z]`; contraste `[2026-11-20T09:00Z, 2026-12-01T09:00Z]` | `false`/`null`; `true`/`hasta` `2026-12-08T09:00:00.000Z` |

Cálculos comprobados: 2-nov → 20-nov = 18 días; 20-nov + 7 = 27-nov; 25-nov 09:00Z está a 5 días del segundo exceso; 1-oct 08:00Z → 1-dic 09:00Z = 31 + 30 = 61 días + 1 h (cambio de hora del 25-oct); 25-nov → 30-nov = 5 días; 30-nov + 7 = 7-dic; 20-nov → 1-dic = 11 días; 1-dic + 7 = 8-dic.

### Notas de verificabilidad (TDD rojo)

- Fallan sin código: CA1, CA3 y CA4 (la función `calcularBloqueo` no existe) y CA1b (además exige bloqueo en el instante exacto del segundo exceso, hoy `false`).
- **CA2 pasa sin código**: el desbloqueo ya responde 409 `USUARIO_BLOQUEADO` con estas filas (equivale a [US-7] CA7 con otras fechas). Es un test de regresión aceptado por el DEV (no falla sin código). El control de CA3 por API también pasa hoy.
- Tests existentes revisados que tocan bloqueo o `excedido`: `e2-us-6` (CA7 y unit `estaBloqueado`), `e2-us-7` (CA7), `e2-us-10` y `e3-us-22` (marcan/guardan `excedido`). Ninguno cambia con `>= 0` ni con la delegación.
