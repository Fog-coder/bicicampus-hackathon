# Design

## Context

Segunda historia de E2. Reutiliza el modelo `usuario`/`reserva`/`prestamo` (ya en `schema.sql`), la cabecera `X-Usuario-Id`, `dentroDeHorario`, `UMBRAL_BATERIA_RESERVA` (`domain/reservas.ts`) y `estaBloqueado` (`domain/usuarios.ts`) de US-6. Spec: `specs/desbloqueo-vehiculo/spec.md`. Motivación: `proposal.md`.

## Goals / Non-Goals

**Goals:** desbloquear con R1 a R6 en funciones puras; crear el Prestamo con código `BC-XXXX` único; detectar la reserva vencida al desbloquear.

**Non-Goals:** caducidad efectiva (US-8), devolución (US-9), UI (US-11), agotamiento de intentos del código.

## Decisions

Las ratifica el DEV al aprobar spec y design (no vienen de la épica salvo donde se cita).

1. **R2 ampliada**: `RESERVADO` solo vale si existe Reserva `ACTIVA` del mismo usuario sobre ese vehículo (E2 R2 «el mismo usuario»).
2. **R4 excluye la reserva que se consume**: cuenta Préstamo `EN_CURSO` del usuario o Reserva `ACTIVA` del usuario con `vehiculo_id` distinto del desbloqueado. Sin esto, desbloquear la propia reserva daría siempre `PRESTAMO_ACTIVO`.
3. **R6 detectada por reloj, sin efectos** (caso 1): Reserva propia `ACTIVA` con `now >= expira_en` → `RESERVA_CADUCADA` (intervalo semiabierto, como el horario). Un desbloqueo fallido no escribe nada; la Reserva se pasa a `CADUCADA` solo en el mantenimiento (US-8). Hasta entonces esa Reserva vencida sigue contando para R4 (igual que en US-6).
4. **Orden**: R1, R2, R3, R4, R5, R6 (el de la tabla de E2); R6 es la última. R2 no cambia: con el vehículo `DISPONIBLE` pasa, y el caso 2 de R6 (post-mantenimiento) se detecta en R6 sin romper ningún CA existente.
8. **R6 caso 2, post-mantenimiento** (decisión del DEV, opción b acotada): `reservaCaducadaPropia` es `true` si la última Reserva del vehículo (`ORDER BY creada_en DESC LIMIT 1`, de cualquier usuario) tiene `estado = 'CADUCADA'` y `usuario_id` = usuario, y no existe ningún `prestamo` del vehículo con `inicio >= reserva.expira_en`. Si otra persona reserva (nueva fila de reserva más reciente) o desbloquea (Prestamo posterior) o u1 vuelve a reservar, deja de cumplirse. La consulta la hace el router; la función pura solo recibe el booleano.
5. **Estado al éxito**, en una transacción de `better-sqlite3`: insertar `prestamo`; `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL`; si había reserva propia, `UPDATE reserva SET estado = 'CONSUMIDA'`. `estacion_origen_id` = `vehiculo.estacion_id` antes del update (E1: `estacionId` es `null` si `EN_USO`; E1 R2 no cuenta los `EN_USO` en docks).
6. **Código `BC-XXXX`**: `'BC-'` + 4 caracteres del alfabeto `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789` (índice 0–25 letras, 26–35 dígitos), cada uno con `aleatorio(36)` (en producción `crypto.randomInt`). Si `existe(codigo)` (consulta `SELECT 1 FROM prestamo WHERE codigo = ?`), se descarta y se repite, hasta 10 intentos; al agotarlos lanza `Error` (→ 500). La columna `codigo` ya es `UNIQUE`.
7. **Códigos HTTP**: todos los errores de negocio son 409 con `BusinessError(409, code, message)`; sin cuerpo; entrada inválida igual que US-6 (422 `VALIDATION_ERROR`, 404 `NOT_FOUND`).

## Interfaz y datos de prueba

### Endpoint

`POST /api/vehiculos/:id/desbloquear`. Cabecera `X-Usuario-Id: <usuarioId>`. Sin cuerpo. Se monta con `app.use('/api', prestamosRouter(db, now))` en `createApp`.

- 201: `{ "id": string, "codigo": string, "vehiculoId": string, "usuarioId": string, "estacionOrigenId": string, "estacionDestinoId": null, "inicio": string, "fin": null, "minutos": null, "estado": "EN_CURSO", "excedido": false }` (`inicio` ISO UTC; para el CA1: `2026-12-01T08:10:00.000Z`, equivalente a 09:10 Madrid). `id` = `randomUUID()`.
- 409: `{ "code": "FUERA_DE_SERVICIO" | "VEHICULO_NO_DISPONIBLE" | "USUARIO_BLOQUEADO" | "PRESTAMO_ACTIVO" | "BATERIA_INSUFICIENTE" | "RESERVA_CADUCADA", "message": string }`.

### Funciones puras

`apps/api/src/domain/prestamos.ts` (sin BD):

```ts
export type CodigoErrorDesbloqueo =
  | 'FUERA_DE_SERVICIO' | 'VEHICULO_NO_DISPONIBLE' | 'USUARIO_BLOQUEADO'
  | 'PRESTAMO_ACTIVO' | 'BATERIA_INSUFICIENTE' | 'RESERVA_CADUCADA';
export function validarDesbloqueo(i: {
  now: Date;
  vehiculo: { estado: EstadoVehiculo; tipo: TipoVehiculo; bateria: number | null };
  reservaPropia: { expiraEn: Date } | null; // Reserva ACTIVA del usuario sobre ESTE vehículo
  reservaCaducadaPropia: boolean; // última Reserva del vehículo CADUCADA del usuario (decisión 8)
  usuarioBloqueado: boolean;
  tieneOtraReservaOPrestamoActivo: boolean; // Préstamo EN_CURSO o Reserva ACTIVA sobre otro vehículo
}): CodigoErrorDesbloqueo | null; // primer fallo en orden R1..R6; null si todo cumple
export function generarCodigoPrestamo(
  existe: (codigo: string) => boolean,
  aleatorio?: (max: number) => number, // por defecto crypto.randomInt
  maxIntentos?: number, // por defecto 10
): string;
```

R2 en `validarDesbloqueo`: `estado === 'DISPONIBLE'` o (`estado === 'RESERVADO'` y `reservaPropia !== null`); si no, `VEHICULO_NO_DISPONIBLE`. R6: `(reservaPropia !== null && now >= reservaPropia.expiraEn) || reservaCaducadaPropia`.

### Datos de partida

Todos los escenarios: `createApp(db, () => new Date('<hora>'))` con `openDb(':memory:')` y `seed(db)`. Reloj por defecto `2026-12-01T09:10:00+01:00`. Todas las peticiones llevan `X-Usuario-Id`. Estaciones de la semilla: B-001, B-002, B-003, P-002 en `ST-01`.

Filas extra que inserta el test tras `seed(db)` (mismas definiciones que en US-6):

- **RES(usuario, vehiculo)**: `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T1', <vehiculo>, <usuario>, '2026-12-01T08:10:00.000Z', '2026-12-01T08:20:00.000Z', 'ACTIVA')` y `UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = <vehiculo>`.
- **RESC(usuario, vehiculo)**: igual que RES pero con `estado = 'CADUCADA'` y sin tocar el vehículo (queda `DISPONIBLE`, como tras el mantenimiento).
- **RES2**: `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T2', 'P-002', 'u2', '2026-12-01T08:22:00.000Z', '2026-12-01T08:32:00.000Z', 'ACTIVA')` y `UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = 'P-002'`.
- **USO2**: `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T2', 'BC-T002', 'P-002', 'u2', 'ST-01', 'ST-01', '2026-12-01T08:21:00.000Z', '2026-12-01T08:24:00.000Z', 3, 'FINALIZADO', 0)`; P-002 queda `DISPONIBLE` en `ST-01` (como tras devolverlo; la semilla ya lo deja así).
- **PRE(usuario)**: `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'B-001', <usuario>, 'ST-01', NULL, '2026-12-01T08:00:00.000Z', NULL, NULL, 'EN_CURSO', 0)` y `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'B-001'`.
- **BLOQ**: para u3, dos filas `prestamo` (`vehiculo_id` 'B-020' y 'B-021', `estacion_origen_id` 'ST-01', `estacion_destino_id` 'ST-02', `estado` 'FINALIZADO', `minutos` 360, `excedido` 1): `('PRE-X1', 'BC-X001', 'B-020', 'u3', ..., inicio '2026-11-25T03:00:00.000Z', fin '2026-11-25T09:00:00.000Z')` y `('PRE-X2', 'BC-X002', 'B-021', 'u3', ..., inicio '2026-11-30T03:00:00.000Z', fin '2026-11-30T09:00:00.000Z')`.

| Escenario | Reloj (Madrid) | Usuario | Filas extra | Petición | Resultado |
|---|---|---|---|---|---|
| CA1 | 09:10 | u1 | ninguna | desbloquear B-001 | 201 (`codigo` `^BC-[A-Z0-9]{4}$`, `estacionOrigenId` ST-01, `inicio` `2026-12-01T08:10:00.000Z`); fila `prestamo` coincidente; `vehiculo` B-001 `EN_USO`, `estacion_id` NULL |
| CA2 | 09:15 (`08:15Z`) | u1 | RES(u1, P-002) | desbloquear P-002 | 201; fila `prestamo`; P-002 `EN_USO`, `estacion_id` NULL; reserva `RES-T1` `CONSUMIDA` |
| CA3 | 09:10 | u2 | RES(u1, P-003) | desbloquear P-003 | 409 `VEHICULO_NO_DISPONIBLE`; `RES-T1` `ACTIVA`; P-003 `RESERVADO` |
| CA4 | 09:10 | u2 | ninguna | desbloquear B-060 (AVERIADO) | 409 `VEHICULO_NO_DISPONIBLE` |
| CA5 | 09:10 | u2 | PRE(u1) | desbloquear B-001 | 409 `VEHICULO_NO_DISPONIBLE` |
| CA6 | 22:05 (`21:05Z`) | u1 | ninguna | desbloquear B-003 | 409 `FUERA_DE_SERVICIO` |
| CA7 | 09:10 | u3, luego u2 | BLOQ | u3 desbloquear B-002; después u2 desbloquear B-002 | 409 `USUARIO_BLOQUEADO`; luego 201 |
| CA8 | 09:10 | u1 | PRE(u1) | desbloquear B-002 | 409 `PRESTAMO_ACTIVO` |
| CA9 | 09:10 | u1 | RES(u1, P-002) | desbloquear B-002 | 409 `PRESTAMO_ACTIVO`; `RES-T1` `ACTIVA`; B-002 `DISPONIBLE` |
| CA10 | 09:10 | u1 | ninguna | desbloquear P-018 (19) | 409 `BATERIA_INSUFICIENTE` |
| CA11 | 09:10 | u1 | ninguna | desbloquear P-017 (20) | 201 (`vehiculoId` P-017, `estado` EN_CURSO) |
| CA12 | 09:21 (`08:21Z`) | u1 | RES(u1, P-002) | desbloquear P-002 | 409 `RESERVA_CADUCADA`; `RES-T1` `ACTIVA`; P-002 `RESERVADO`; `prestamo` sin filas |
| CA15 | 09:21 (`08:21Z`) | u1 | RESC(u1, P-002) | desbloquear P-002 | 409 `RESERVA_CADUCADA`; `RES-T1` `CADUCADA`; P-002 `DISPONIBLE`; `prestamo` sin filas |
| CA16 | 09:23 (`08:23Z`) | u1, luego u2 | RESC(u1, P-002) + RES2 | u1 desbloquear P-002; después u2 desbloquear P-002 | 409 `VEHICULO_NO_DISPONIBLE`; luego 201 (`usuarioId` u2), `RES-T2` `CONSUMIDA` |
| CA17 | 09:25 (`08:25Z`) | u1 | RESC(u1, P-002) + USO2 | u1 desbloquear P-002 | 201 (`vehiculoId` P-002, `usuarioId` u1, `estado` EN_CURSO); `prestamo` con 2 filas; `RES-T1` `CADUCADA` |
| CA13 | 22:05 | u1 | PRE(u1) | desbloquear P-018 | 409 `FUERA_DE_SERVICIO` |
| CA14 | 09:10 | u1, luego u2 | ninguna | u1 desbloquear B-001; u2 desbloquear B-002 | 201 y 201; códigos distintos; 2 filas `prestamo` |

Pruebas unitarias de las funciones puras:

- CA12b: `validarDesbloqueo({ now, vehiculo: { estado: 'RESERVADO', tipo: 'PATINETE', bateria: 96 }, reservaPropia: { expiraEn: new Date('2026-12-01T08:20:00Z') }, reservaCaducadaPropia: false, usuarioBloqueado: false, tieneOtraReservaOPrestamoActivo: false })` con `now = 2026-12-01T08:19:59.999Z` → `null`; con `now = 2026-12-01T08:20:00.000Z` → `'RESERVA_CADUCADA'`.
- CA14b: `generarCodigoPrestamo((c) => c === 'BC-AAAA', aleatorio)` con `aleatorio` que devuelve en orden 0,0,0,0,0,0,0,1 → `'BC-AAAB'`; `generarCodigoPrestamo(() => false, aleatorio)` con 26,27,28,29 → `'BC-0123'`. `aleatorio` es una función de test con un contador sobre un array.

## Risks / Trade-offs

- [Reserva vencida sigue `ACTIVA` y `RESERVADO` hasta que corra US-8] → coherente con E2 R6 (la caducidad la hace el proceso); mientras tanto otro usuario ve `VEHICULO_NO_DISPONIBLE` y el propio usuario `RESERVA_CADUCADA`.
- [Tras el mantenimiento, u1 sigue sin poder desbloquear ese vehículo mientras su Reserva `CADUCADA` sea la última y nadie más lo reserve o desbloquee] → decisión del DEV (opción b acotada), coherente con el ejemplo de E2, US-8 CA2 y CA5.
- [`estacion_id = NULL` al desbloquear] → lo pide E1 (`estacionId` null si `EN_USO`); US-9 lo restablecerá al devolver.
