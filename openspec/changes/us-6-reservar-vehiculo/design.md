# Design

## Context

Primera historia de E2 y primer router que usa el reloj `now` de `createApp(db, now)` (hoy `void now` en `app.ts`). Hoy no existen usuarios, reservas ni préstamos en el esquema (`schema.sql` solo tiene `estacion` y `vehiculo`). Spec: `specs/reserva-vehiculo/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** reservar con R1 a R5 en funciones puras; fijar el modelo de datos `usuario`/`reserva`/`prestamo` que usarán US-7 a US-10; fijar cómo se identifica al usuario y cómo se simula el bloqueo.

**Non-Goals:** desbloqueo, caducidad, devolución, UI, cálculo completo de bloqueo de E3.

## Decisions

Las cuatro primeras son decisiones del equipo que no vienen de la épica y las ratifica el DEV al aprobar spec y design.

1. **Identificación del usuario de demo**: cabecera HTTP `X-Usuario-Id` (p. ej. `u1`). Sin login ni JWT (E0). La UI (US-11) enviará la cabecera con el usuario elegido en el selector de demo. Alternativa descartada: id en el cuerpo (los endpoints de E2 no llevan cuerpo en reservar/desbloquear).
2. **Usuario bloqueado (R3)**: no se guarda; se deriva de la tabla `prestamo` con la función pura `estaBloqueado(excesos, now)` (E3 R5). En tests se simula insertando dos filas `prestamo` FINALIZADO con `excedido = 1` (ver datos). Alternativa descartada: columna `bloqueado_hasta` en `usuario` (E3 dice que no se guarda como estado y habría dos fuentes de verdad).
3. **Códigos HTTP**: todos los errores de reserva son 409 (la épica admite 409 o 422); se usa `BusinessError(409, code, message)` de `errors.ts`.
4. **Modelo compartido** (añadir a `schema.sql` con `CREATE TABLE IF NOT EXISTS`, sin migraciones; fechas como texto ISO UTC de `Date.toISOString()`, p. ej. `2026-12-01T08:10:00.000Z`; el test compara instantes, no cadenas con offset):

```sql
CREATE TABLE IF NOT EXISTS usuario (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('USUARIO','OPERARIO','GESTOR'))
);
CREATE TABLE IF NOT EXISTS reserva (
  id TEXT PRIMARY KEY,
  vehiculo_id TEXT NOT NULL REFERENCES vehiculo(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  creada_en TEXT NOT NULL,
  expira_en TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('ACTIVA','CONSUMIDA','CADUCADA'))
);
CREATE TABLE IF NOT EXISTS prestamo (
  id TEXT PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  vehiculo_id TEXT NOT NULL REFERENCES vehiculo(id),
  usuario_id TEXT NOT NULL REFERENCES usuario(id),
  estacion_origen_id TEXT NOT NULL REFERENCES estacion(id),
  estacion_destino_id TEXT REFERENCES estacion(id),
  inicio TEXT NOT NULL,
  fin TEXT,
  minutos INTEGER,
  estado TEXT NOT NULL CHECK (estado IN ('EN_CURSO','FINALIZADO')),
  excedido INTEGER NOT NULL DEFAULT 0 CHECK (excedido IN (0,1))
);
```

   Mismos campos que el diccionario de E2, en snake_case como `vehiculo`. `seed(db)` añade (INSERT OR IGNORE) `usuario`: u1 Laia Ferrer USUARIO, u2 Marc Soler USUARIO, u3 Nerea Climent USUARIO, u4 Pau Gisbert OPERARIO, u5 Joan Martí GESTOR (E0). El `id` de una reserva nueva lo genera la API (`randomUUID()`). E3 añadirá `importe_cent`, `recargo_cent` y `bono_aplicado` a `prestamo`.
5. **R4 y caducidad**: «tiene reserva» = existe fila `reserva` con `estado = 'ACTIVA'` del usuario; «tiene préstamo» = existe fila `prestamo` con `estado = 'EN_CURSO'`. No se mira `expira_en` (lo caduca US-8).
6. **Escritura**: insertar la reserva y actualizar el vehículo en una transacción de `better-sqlite3`.

## Interfaz y datos de prueba

### Endpoint

`POST /api/vehiculos/:id/reservar`. Cabecera `X-Usuario-Id: <usuarioId>`. Sin cuerpo. Se monta con `app.use('/api', reservasRouter(db, now))` en `createApp` (quitar el `void now`).

- 201: `{ "id": string, "vehiculoId": string, "usuarioId": string, "creadaEn": string, "expiraEn": string, "estado": "ACTIVA" }` (`creadaEn` y `expiraEn` ISO UTC; para el CA1: `2026-12-01T08:10:00.000Z` y `2026-12-01T08:20:00.000Z`, equivalentes a 09:10 y 09:20 Madrid).
- 409: `{ "code": "FUERA_DE_SERVICIO" | "VEHICULO_NO_DISPONIBLE" | "USUARIO_BLOQUEADO" | "PRESTAMO_ACTIVO" | "BATERIA_INSUFICIENTE", "message": string }`.

### Funciones puras

`apps/api/src/domain/reservas.ts` (sin BD; tipos `TipoVehiculo`, `EstadoVehiculo` de `domain/estaciones.ts`):

```ts
export const DURACION_RESERVA_MIN = 10;
export type CodigoErrorReserva =
  | 'FUERA_DE_SERVICIO' | 'VEHICULO_NO_DISPONIBLE' | 'USUARIO_BLOQUEADO'
  | 'PRESTAMO_ACTIVO' | 'BATERIA_INSUFICIENTE';
export function dentroDeHorario(now: Date): boolean; // hora Madrid >= 07:00 y < 22:00
export function calcularExpiracion(creadaEn: Date): Date; // creadaEn + 10 min
export function validarReserva(i: {
  now: Date;
  vehiculo: { estado: EstadoVehiculo; tipo: TipoVehiculo; bateria: number | null };
  usuarioBloqueado: boolean;
  tieneReservaOPrestamoActivo: boolean;
}): CodigoErrorReserva | null; // primer fallo en orden R1..R5; null si todo cumple
```

`apps/api/src/domain/usuarios.ts`:

```ts
export function estaBloqueado(excesos: Date[], now: Date): boolean;
// excesos = `fin` de los prestamo FINALIZADO con excedido = 1 del usuario.
// true si hay dos con diferencia <= 30 días y el segundo (más reciente de la pareja) < now y now - segundo < 7 días.
```

El router lee de BD (vehículo, excesos, reserva ACTIVA, préstamo EN_CURSO), llama a las funciones puras y traduce el código a `BusinessError(409, code, message)`.

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('<hora>'))` con `openDb(':memory:')` y `seed(db)`. Reloj por defecto `2026-12-01T09:10:00+01:00`. Todas las peticiones llevan `X-Usuario-Id`.

Filas extra que inserta el test tras `seed(db)` (mismas definiciones en todos los escenarios):

- **RES(usuario, vehiculo)**: `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T1', <vehiculo>, <usuario>, '2026-12-01T08:10:00.000Z', '2026-12-01T08:20:00.000Z', 'ACTIVA')` y `UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = <vehiculo>`.
- **PRE(usuario)**: `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'B-001', <usuario>, 'ST-01', NULL, '2026-12-01T08:00:00.000Z', NULL, NULL, 'EN_CURSO', 0)` y `UPDATE vehiculo SET estado = 'EN_USO' WHERE id = 'B-001'`.
- **BLOQ**: para u3, dos filas `prestamo` (`vehiculo_id` 'B-020' y 'B-021', `estacion_origen_id` 'ST-01', `estacion_destino_id` 'ST-02', `estado` 'FINALIZADO', `minutos` 360, `excedido` 1):
  - `('PRE-X1', 'BC-X001', 'B-020', 'u3', ..., inicio '2026-11-25T03:00:00.000Z', fin '2026-11-25T09:00:00.000Z')` (10:00 Madrid)
  - `('PRE-X2', 'BC-X002', 'B-021', 'u3', ..., inicio '2026-11-30T03:00:00.000Z', fin '2026-11-30T09:00:00.000Z')` (10:00 Madrid)

| Escenario | Reloj (Madrid) | Usuario | Filas extra | Petición | Resultado |
|---|---|---|---|---|---|
| CA1 | 09:10 | u1 | ninguna | reservar P-002 (batería 96) | 201; fila `reserva` creada_en `2026-12-01T08:10:00.000Z`, expira_en `...08:20:00.000Z`; `vehiculo` P-002 `RESERVADO` |
| CA2 | 22:05 (`21:05Z`) | u1 | ninguna | reservar B-003 | 409 `FUERA_DE_SERVICIO` |
| CA3 | 06:59 (`05:59Z`) | u1 | ninguna | reservar B-003 | 409 `FUERA_DE_SERVICIO` |
| CA4 | 07:00 (`06:00Z`) | u1 | ninguna | reservar B-003 | 201 |
| CA5 | 09:10 | u2 | ninguna | reservar B-060 (AVERIADO) | 409 `VEHICULO_NO_DISPONIBLE` |
| CA6 | 09:10 | u2 | RES(u1, P-003) | reservar P-003 | 409 `VEHICULO_NO_DISPONIBLE` |
| CA7 | 09:10 | u3, luego u2 | BLOQ | u3 reservar B-002; después u2 reservar B-002 | 409 `USUARIO_BLOQUEADO`; luego 201 |
| CA8 | 09:10 | u1 | PRE(u1) | reservar B-002 | 409 `PRESTAMO_ACTIVO` |
| CA9 | 09:10 | u1 | RES(u1, P-002) | reservar B-002 | 409 `PRESTAMO_ACTIVO` |
| CA10 | 09:10 | u1 | ninguna | reservar P-018 (19) | 409 `BATERIA_INSUFICIENTE` |
| CA11 | 09:10 | u1 | ninguna | reservar P-017 (20) | 201 |
| CA12 | 09:10 | u1 | ninguna | reservar B-001 (bateria null) | 201 |
| CA13 | 22:05 | u1 | PRE(u1) | reservar B-060 | 409 `FUERA_DE_SERVICIO` |
| CA14 | 09:10 | u3 | BLOQ + PRE(u3) + RES(u2, P-018) | reservar P-018 | 409 `VEHICULO_NO_DISPONIBLE` |
| CA15 | 22:00 (`21:00Z`) | u1 | ninguna | reservar B-003 | 409 `FUERA_DE_SERVICIO` |

En CA14 y CA8/CA13, PRE ocupa B-001; en CA14 el usuario es u3 (la fila PRE se inserta con `usuario_id` 'u3').

Pruebas unitarias de las funciones puras (mismos valores que los escenarios): `dentroDeHorario(new Date('2026-12-01T21:05:00Z'))` false; `...T05:59:00Z` false; `...T06:00:00Z` true; `dentroDeHorario(new Date('2026-12-01T21:00:00Z'))` false. `calcularExpiracion(new Date('2026-12-01T08:10:00Z'))` = `2026-12-01T08:20:00Z`. `estaBloqueado([2026-11-25T09:00Z, 2026-11-30T09:00Z], 2026-12-01T08:10Z)` true; `estaBloqueado([], now)` false.

## Risks / Trade-offs

- [E3 puede definir otro instante de exceso (p. ej. `inicio`)] → la función `estaBloqueado` es el único punto a cambiar; E3 lo ajustará con `modify-spec`.
- [Cabecera en vez de sesión] → válido para la demo; sin login (E0).
- [Reserva vencida pero no caducada sigue contando para R4 hasta que corra el mantenimiento] → es lo que dice E2 R6 (la caducidad la hace el proceso, US-8).
