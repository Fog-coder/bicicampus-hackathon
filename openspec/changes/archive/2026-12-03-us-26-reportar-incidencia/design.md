# Design

## Context

Primera historia de E4. Reutiliza `usuario` (cabecera `X-Usuario-Id`), `vehiculo` y `BusinessError` de US-6, y el patrón de router `xRouter(db, now)` montado con `app.use('/api', …)`. Hoy no existe la tabla `incidencia`. Spec: `specs/reporte-incidencias/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** alta de incidencias con R1 a R4 en funciones puras; fijar el modelo de datos `incidencia` que compartirán US-27 a US-32.

**Non-Goals:** efectos sobre vehículo, reserva y préstamo (US-27, US-28); cola, cambio de estado y resolución (US-29 a US-31); panel (US-32); UI.

## Decisions

1. **Ruta e identificación**: `POST /api/vehiculos/:id/incidencias`, cabecera `X-Usuario-Id` (como reservas y zonas). No colisiona con `GET /api/vehiculos` ni con `POST /api/vehiculos/:id/reservar|desbloquear`.
2. **Códigos HTTP** (la épica admite 409 o 422): `DESCRIPCION_INVALIDA` y `TIPO_NO_APLICABLE` → **422** (la entrada no es aceptable); `INCIDENCIA_DUPLICADA` y `LIMITE_INCIDENCIAS` → **409** (chocan con el estado actual); tipo fuera del catálogo → 422 `VALIDATION_ERROR` (CA15). Se lanzan con `BusinessError(status, code, message)`.
3. **Orden de evaluación** (sin CA, decisión de equipo): cabecera → usuario existente → vehículo existente (404 `NOT_FOUND { code, message }`, como US-6) → `tipo` del catálogo (`VALIDATION_ERROR`) → R1 → R2 → R3 → R4; gana el primer fallo y no se escribe nada. Motivo: de lo barato y estructural a lo que consulta historial.
4. **Esquema zod** (`routes/incidencias.ts`):

```ts
const schemaCabecera = z.object({ 'x-usuario-id': z.string().min(1) });
const schemaParams = z.object({ id: z.string().min(1) });
const schemaTipo = z.object({ tipo: z.enum(['FRENOS', 'PINCHAZO', 'BATERIA', 'LUCES', 'CADENA', 'OTRO']) });
// R1: cualquier fallo de `descripcion` (ausente, no string, <5, >200) => DESCRIPCION_INVALIDA
const schemaDescripcion = z.object({ descripcion: z.string().min(5).max(200) }); // sin trim
```

   El router valida `tipo` con `schemaTipo` (fallo → 422 `VALIDATION_ERROR`) y `descripcion` con `schemaDescripcion` (fallo → 422 `DESCRIPCION_INVALIDA`); R2 a R4 las decide `validarReporte`. Longitud = `string.length` del texto recibido, sin recortar (sin CA para espacios).
5. **Modelo de datos compartido US-26..US-32** (añadir a `schema.sql` con `CREATE TABLE IF NOT EXISTS`, sin migraciones; fechas ISO UTC de `Date.toISOString()`; snake_case como el resto de tablas):

```sql
CREATE TABLE IF NOT EXISTS incidencia (
  id TEXT PRIMARY KEY,
  vehiculo_id TEXT NOT NULL REFERENCES vehiculo(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('FRENOS','PINCHAZO','BATERIA','LUCES','CADENA','OTRO')),
  gravedad TEXT NOT NULL CHECK (gravedad IN ('GRAVE','LEVE')),
  descripcion TEXT NOT NULL CHECK (length(descripcion) BETWEEN 5 AND 200),
  estado TEXT NOT NULL CHECK (estado IN ('ABIERTA','EN_REPARACION','RESUELTA')),
  creada_en TEXT NOT NULL,
  resuelta_en TEXT
);
```

   - `gravedad` se guarda derivada del `tipo` (US-27, US-29 y US-32 la leen sin recalcular).
   - `creada_en` ordena la cola por antigüedad (US-29); `resuelta_en` NULL hasta resolver (US-30); `estado` y `resuelta_en` los modifica US-30, no esta historia.
   - R3 y R4 se calculan desde esta tabla (no se guardan contadores): R3 = fila del mismo `usuario_id`, `vehiculo_id` y `tipo` con `estado <> 'RESUELTA'` (`EN_REPARACION` cuenta como sin resolver); R4 = filas del `usuario_id` cuyo `creada_en` cae en el día natural de Madrid de `now`, en cualquier estado.
6. **Semilla**: `seed(db)` añade con `INSERT OR IGNORE` la fila `('INC-01', 'B-060', 'u2', 'FRENOS', 'GRAVE', 'Freno trasero sin respuesta', 'ABIERTA', '2026-11-29T09:00:00.000Z', NULL)` (29-nov-2026 10:00 Madrid; la épica solo da el día, la hora es del equipo). Es el dato de CA10 y de US-29 a US-32.
7. **Id nuevo**: `randomUUID()` (como `reserva`). **Escritura**: un solo `INSERT` con `creada_en = now().toISOString()`, `estado = 'ABIERTA'`, `resuelta_en = NULL`; no se toca `vehiculo` (R5 es de US-27).
8. **Día natural de Madrid**: se calcula con `Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' })` sobre cada instante y se comparan las fechas `AAAA-MM-DD`; no se usa el día UTC (CA13 lo distingue con su control).

## Interfaz y datos de prueba

### Endpoint

`POST /api/vehiculos/:id/incidencias`. Cabecera `X-Usuario-Id: <usuarioId>`. Cuerpo `{ "tipo": string, "descripcion": string }`. Se monta con `app.use('/api', incidenciasRouter(db, now))` en `createApp`.

- 201: `{ "id": string, "vehiculoId": string, "usuarioId": string, "tipo": string, "gravedad": "GRAVE" | "LEVE", "descripcion": string, "estado": "ABIERTA", "creadaEn": string, "resueltaEn": null }` (`creadaEn` ISO UTC; para el CA1: `2026-12-01T08:10:00.000Z`, equivalente a 09:10 Madrid).
- 422: `{ "code": "DESCRIPCION_INVALIDA" | "TIPO_NO_APLICABLE" | "VALIDATION_ERROR", "message": string }`.
- 409: `{ "code": "INCIDENCIA_DUPLICADA" | "LIMITE_INCIDENCIAS", "message": string }`.

### Funciones puras

`apps/api/src/domain/incidencias.ts` (sin BD; reutiliza `TipoVehiculo` de `domain/estaciones.ts`):

```ts
export type TipoIncidencia = 'FRENOS' | 'PINCHAZO' | 'BATERIA' | 'LUCES' | 'CADENA' | 'OTRO';
export type GravedadIncidencia = 'GRAVE' | 'LEVE';
export type EstadoIncidencia = 'ABIERTA' | 'EN_REPARACION' | 'RESUELTA';
export type CodigoErrorReporte =
  | 'DESCRIPCION_INVALIDA' | 'TIPO_NO_APLICABLE' | 'INCIDENCIA_DUPLICADA' | 'LIMITE_INCIDENCIAS';
export const LIMITE_INCIDENCIAS_DIA = 5;
export function gravedadDeTipo(tipo: TipoIncidencia): GravedadIncidencia; // FRENOS, PINCHAZO => GRAVE; resto LEVE
export function esDuplicada(
  propias: { vehiculoId: string; tipo: TipoIncidencia; estado: EstadoIncidencia }[],
  vehiculoId: string,
  tipo: TipoIncidencia,
): boolean; // existe una propia del mismo vehículo y tipo con estado distinto de RESUELTA
export function superaLimiteDiario(creadasPrevias: Date[], now: Date): boolean; // >= 5 en el mismo día natural de Madrid que now
export function validarReporte(i: {
  now: Date;
  tipo: TipoIncidencia;
  descripcion: string; // ya validada por zod (5..200)
  vehiculo: { id: string; tipo: TipoVehiculo };
  propias: { vehiculoId: string; tipo: TipoIncidencia; estado: EstadoIncidencia; creadaEn: Date }[]; // todas las del usuario
}): Exclude<CodigoErrorReporte, 'DESCRIPCION_INVALIDA'> | null; // primer fallo en orden R2, R3, R4; null si todo cumple
```

R1 la resuelve zod en el router (la longitud no va en `validarReporte`). Todas las funciones usan el `now` recibido.

Pruebas unitarias de las funciones puras (mismos valores que los escenarios): `gravedadDeTipo('LUCES')` = `'LEVE'`; `gravedadDeTipo('PINCHAZO')` = `'GRAVE'`; `esDuplicada([{ vehiculoId: 'B-004', tipo: 'LUCES', estado: 'ABIERTA' }], 'B-004', 'LUCES')` true y con `estado: 'RESUELTA'` false; `superaLimiteDiario` con 5 fechas `2026-12-01T07:00:00.000Z` y `now = 2026-12-01T08:10:00Z` true, con 4 false, con 5 fechas `2026-11-30T22:50:00.000Z` false y con 5 fechas `2026-11-30T23:30:00.000Z` true.

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('2026-12-01T09:10:00+01:00'))` (`08:10Z`) con `openDb(':memory:')` y `seed(db)`. Todas las peticiones llevan `X-Usuario-Id`. Usuarios: u1 y u2 (USUARIO). Tras `seed(db)` la tabla `incidencia` tiene 1 fila (`INC-01`). Vehículos (todos `DISPONIBLE` salvo B-060): B-003 a B-007, B-010 a B-015 bicis; P-001 patinete (batería 100); B-060 `AVERIADO`.

Filas extra que inserta el test tras `seed(db)` en `incidencia` (todas con `estado` 'ABIERTA', `descripcion` 'Incidencia previa', `resuelta_en` NULL, `usuario_id` el indicado):

- **PREVIAS(usuario, n, creada_en)**: las `n` primeras filas de esta lista, con ese `usuario_id` y ese `creada_en`:
  1. `('INC-T1', 'B-011', <usuario>, 'LUCES', 'LEVE', …)`
  2. `('INC-T2', 'B-012', <usuario>, 'CADENA', 'LEVE', …)`
  3. `('INC-T3', 'B-013', <usuario>, 'OTRO', 'LEVE', …)`
  4. `('INC-T4', 'B-014', <usuario>, 'FRENOS', 'GRAVE', …)`
  5. `('INC-T5', 'B-015', <usuario>, 'PINCHAZO', 'GRAVE', …)`

  Columnas: `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en)`. Vehículos y tipos distintos, sin duplicadas entre sí ni con las peticiones de los escenarios.
- **RESUELTA_U1**: `('INC-T9', 'B-004', 'u1', 'LUCES', 'LEVE', 'Luz trasera no enciende', 'RESUELTA', '2026-11-29T09:00:00.000Z', '2026-11-30T09:00:00.000Z')`.

El test cuenta filas con `SELECT COUNT(*) AS n FROM incidencia`.

| Escenario | Usuario | Filas extra | Petición(es) | Resultado |
|---|---|---|---|---|
| CA1 | u1 | ninguna | `POST /api/vehiculos/B-004/incidencias` `{ "tipo": "LUCES", "descripcion": "Luz trasera no enciende" }` | 201 con los campos de la spec; `incidencia` 2 filas, la nueva `ABIERTA`, `resuelta_en` NULL |
| CA2 | u1 | ninguna | `POST /api/vehiculos/B-003/incidencias` `{ "tipo": "PINCHAZO", "descripcion": "Rueda delantera pinchada" }` | 201, `gravedad` "GRAVE", `estado` "ABIERTA" |
| CA3 | u1 | ninguna | B-005 `{ "tipo": "OTRO", "descripcion": "mal" }` | 422 `DESCRIPCION_INVALIDA`; 1 fila |
| CA4 | u1 | ninguna | en orden: B-005 `OTRO` "abcde"; B-006 `OTRO` "a"×200; B-007 `OTRO` "abcd"; B-007 `OTRO` "a"×201 | 201 (`gravedad` "LEVE" la primera), 201, 422 `DESCRIPCION_INVALIDA`, 422 `DESCRIPCION_INVALIDA`; 3 filas |
| CA5 | u1 | ninguna | B-005 `{ "tipo": "OTRO" }` | 422 `DESCRIPCION_INVALIDA`; 1 fila |
| CA6 | u1 | ninguna | B-005 `{ "tipo": "BATERIA", "descripcion": "Sin batería" }` | 422 `TIPO_NO_APLICABLE`; 1 fila |
| CA7 | u1 | ninguna | P-001 `{ "tipo": "BATERIA", "descripcion": "No carga la batería" }` | 201, `gravedad` "LEVE" |
| CA8 | u1 | ninguna | B-004 `LUCES` "Luz trasera no enciende" (201); luego B-004 `LUCES` "Luz trasera sigue apagada" | 201; luego 409 `INCIDENCIA_DUPLICADA`; 2 filas |
| CA9 | u1 | RESUELTA_U1 | B-004 `LUCES` "Luz trasera no enciende" | 201, `estado` "ABIERTA" |
| CA10 | u1, luego u2 | ninguna (semilla `INC-01`) | u1: B-060 `FRENOS` "Frenos sin respuesta"; después u2: B-060 `FRENOS` "Frenos sin respuesta" | 201 (`usuarioId` "u1", `gravedad` "GRAVE"); luego 409 `INCIDENCIA_DUPLICADA` |
| CA11 | u1 | PREVIAS(u1, 5, `2026-12-01T07:00:00.000Z`) | B-010 `OTRO` "Sexta incidencia" | 409 `LIMITE_INCIDENCIAS`; 6 filas |
| CA12 | u1 | PREVIAS(u1, 4, `2026-12-01T07:00:00.000Z`) | B-010 `CADENA` "Quinta incidencia" | 201, `tipo` "CADENA", `gravedad` "LEVE" |
| CA13 | u1 | PREVIAS(u1, 5, `2026-11-30T22:50:00.000Z`); control en una BD nueva: PREVIAS(u1, 5, `2026-11-30T23:30:00.000Z`) | B-010 `OTRO` "Incidencia del día" (en cada BD) | 201; control 409 `LIMITE_INCIDENCIAS` |
| CA14 | u2 | PREVIAS(u1, 5, `2026-12-01T07:00:00.000Z`) | u2: B-010 `OTRO` "Incidencia de u2" | 201, `usuarioId` "u2" |
| CA15 | u1 | ninguna | B-005 `{ "tipo": "RUIDO", "descripcion": "Hace un ruido raro" }`; control: B-005 `{ "tipo": "OTRO", "descripcion": "Hace un ruido raro" }` | 422 `VALIDATION_ERROR`; 1 fila; control 201 |

## Risks / Trade-offs

- [Orden R1–R4 sin CA que lo pruebe] → queda fijado aquí; si el DEV quiere verificarlo, añadir un CA (p. ej. descripción corta sobre una bici con `BATERIA` → `DESCRIPCION_INVALIDA`).
- [`EN_REPARACION` cuenta como "sin resolver" en R3 sin CA] → coherente con la épica ("sin resolver"); un test de US-30 puede cubrirlo.
- [Descripción de solo espacios con 5 o más caracteres se acepta] → la épica no lo excluye; recortar espacios sería inventar una regla.
- [US-27 añadirá el cambio de estado del vehículo en el mismo router] → esta historia solo hace el `INSERT`; US-27 amplía la transacción con `modify-spec`.
