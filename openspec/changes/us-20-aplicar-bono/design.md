# Design

## Context

Épica E3 (`docs/epicas/E3.md`), historia [US-20] (issue #61). Parte de [US-19] (`tarifa-prestamo`): `calcularImporteBase` y las columnas `importe_cent`, `recargo_cent`, `bono_aplicado` de `prestamo` ya existen. Esta historia añade el bono; tope diario, recargo y bloqueo son de US-21..US-22.

## Goals / Non-Goals

**Goals:** leer el bono vigente al inicio del préstamo, aplicarlo al importe y devolver/guardar `bonoAplicado`.

**Non-Goals:** contratar un bono (`POST /usuarios/:id/bonos`, R6-R8), tope, recargo, "Mi cuenta" y UI.

## Decisions

- **Spec:** `modify-spec` sobre `tarifa-prestamo` (la capacidad "tarifa del préstamo" ya existe y el bono solo cambia cómo se calcula `importeCent`/`bonoAplicado` en el mismo endpoint). Se modifica el requisito R1 (su frase "`bonoAplicado` = null en esta historia") y se añade el requisito R2.
- **Origen del bono:** tabla nueva `bono` (`id TEXT PRIMARY KEY`, `usuario_id TEXT NOT NULL REFERENCES usuario(id)`, `tipo TEXT NOT NULL CHECK (tipo IN ('BASICO','PLUS'))`, `desde TEXT NOT NULL`, `hasta TEXT NOT NULL`, fechas `YYYY-MM-DD`), con `CREATE TABLE IF NOT EXISTS` en `schema.sql`, sin migraciones. La reutilizará la historia de contratar bono.
- **Semilla** (`seed(db)`, `INSERT OR IGNORE`, E0 y E3): `BON-01` u2 `PLUS` `2026-11-15`..`2026-12-14`; `BON-02` u3 `BASICO` `2026-11-01`..`2026-11-30`. u1 no tiene bono.
- **"Se fija al inicio":** no se añaden columnas a `prestamo`. Al devolver se busca el bono del titular del préstamo cuyo `desde <= día(inicio) <= hasta`, con `día(inicio)` = fecha de `prestamo.inicio` en `Europe/Madrid` (`YYYY-MM-DD`). `inicio` es inmutable, así que la elección no depende de la fecha de devolución; el reloj solo interviene en `minutos`. Así no cambia el esquema de `prestamo` ni el desbloqueo (US-7).
- **Tests existentes revisados** (lección US-19): `e2-us-7.test.ts` compara la fila `prestamo` completa con `toEqual`, y esta historia **no añade columnas a `prestamo`**, así que no se rompe. `e2-us-9/10` devuelven con u1/u2 y no comprueban importes; `e3-us-19` usa u1 (sin bono) y sigue igual. No se editan tests existentes. `seed(db)` solo añade filas a una tabla nueva.
- Funciones puras en `domain/tarifas.ts`; `calcularImporteBase` no cambia.

## Risks / Trade-offs

- Una base local ya creada no tiene la tabla `bono` (`CREATE TABLE IF NOT EXISTS` la crea al abrirla) pero sí requiere `npm run seed` para los bonos de u2 y u3.
- Un bono contratado el mismo día con `desde` = hoy cubriría un préstamo iniciado antes ese mismo día (la vigencia es por día natural, R2). Aceptado: R2 define la vigencia en fechas.

## Interfaz y datos de prueba

### Endpoint

`POST /api/prestamos/:id/devolver` (existente, specs `devolucion-vehiculo` y `tarifa-prestamo`), cabecera `X-Usuario-Id`, cuerpo `{ "estacionId": "ST-05" }`. Respuesta 200: Prestamo con `importeCent`, `recargoCent` (0), `bonoAplicado: "BASICO" | "PLUS" | null`. No hay endpoints nuevos.

### Funciones puras (`apps/api/src/domain/tarifas.ts`)

```ts
export type TipoBono = 'BASICO' | 'PLUS';
export function bonoVigente(bonos: { tipo: TipoBono; desde: string; hasta: string }[], inicio: Date): TipoBono | null; // día de `inicio` en Europe/Madrid, desde y hasta incluidos
export function calcularImporte(tipo: 'BICI' | 'PATINETE', minutos: number, bono: TipoBono | null): number; // céntimos
```

`calcularImporte`: BICI con bono (`BASICO` o `PLUS`) = `50 * ceil(max(0, minutos - 60) / 15)`; PATINETE con `PLUS` = `floor((calcularImporteBase + 1) / 2)` (50 %, `.5` hacia arriba); sin bono, o PATINETE con `BASICO`, = `calcularImporteBase`. `bonoAplicado` = tipo del bono vigente al inicio siempre que haya uno (decisión del DEV: también `BASICO` en patinete), `null` si no. Los escenarios solo ejercen estas funciones a través del endpoint.

### Datos de partida

Sobre `seed(db)` (incluye `BON-01` y `BON-02`). Para cada escenario el test inserta filas `prestamo` y pone el vehículo en `EN_USO` con `estacion_id = NULL`, como en US-19. Fila común: `codigo` = `BC-T001` (`BC-T002` para PRE-T2), `estacion_origen_id = 'ST-01'`, `estacion_destino_id = NULL`, `fin = NULL`, `minutos = NULL`, `estado = 'EN_CURSO'`, `excedido = 0`, `importe_cent`/`recargo_cent`/`bono_aplicado` = `NULL`. Devolución a `ST-05` (8 vehículos de 12 docks, caben 2 devoluciones). `fin` = reloj.

Salvo que se diga lo contrario, reloj `2026-12-01T08:50:00.000Z` (09:50 Madrid, UTC+1).

| Escenario | Fila(s) `prestamo` | Filas extra / reloj | Esperado |
|---|---|---|---|
| CA1 | PRE-T1: u2, B-001, `inicio` `2026-12-01T07:20:00.000Z` (90 min) | — | 100, `PLUS` |
| CA2 | PRE-T1: u2, P-001, `inicio` `2026-12-01T08:40:00.000Z` (10 min) | — | 100, `PLUS` |
| CA3 | PRE-T1: u1, B-001, `inicio` `2026-12-01T07:50:00.000Z` (60 min) | `bono` `BON-T1`: u1, `BASICO`, `2026-11-20`..`2026-12-19` | 0, `BASICO` |
| CA4 | PRE-T1: u1, P-001, `inicio` `2026-12-01T08:40:00.000Z` (10 min); control PRE-T2: u2, P-002, mismo `inicio` | `BON-T1` como CA3 | PRE-T1 200, `BASICO`; control PRE-T2 100, `PLUS` |
| CA5 | PRE-T1: u3, B-001, `inicio` `2026-12-01T07:50:00.000Z` (60 min); control PRE-T2: u2, B-002, mismo `inicio` | — | PRE-T1 100, `null`; control PRE-T2 0, `PLUS` |
| CA6 | PRE-T1: u2, B-001, `inicio` `2026-12-14T22:50:00.000Z` (23:50 Madrid del 14-dic) | reloj `2026-12-15T00:20:00.000Z` (01:20 Madrid del 15-dic, 90 min) | 100, `PLUS` |
| CA7 | PRE-T1: u2, B-001, `inicio` `2026-11-14T23:30:00.000Z` (00:30 Madrid del 15-nov, 90 min); control PRE-T2: u2, B-002, `inicio` `2026-11-14T22:59:00.000Z` (23:59 Madrid del 14-nov, 121 min) | reloj `2026-11-15T01:00:00.000Z` | PRE-T1 `PLUS`, 100; control PRE-T2 `null`, 350 |
| CA8 | PRE-T1: u2, P-001, `inicio` `2026-12-01T08:39:00.000Z` (11 min) | — | 108 |

Las filas PRE-T2 son otra fila `prestamo` con `id = 'PRE-T2'` y su `vehiculo_id` y `usuario_id`; el test las devuelve con la cabecera de su titular y el mismo cuerpo.

No hay UI en esta historia.
