import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { calcularExpiracion, dentroDeHorario, validarReserva } from '../src/domain/reservas.js';
import { estaBloqueado } from '../src/domain/usuarios.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T09:10:00+01:00';

function montar(hora = RELOJ) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(hora));
  return { db, app };
}

const reservar = (app: ReturnType<typeof createApp>, usuario: string, vehiculo: string) =>
  request(app).post(`/api/vehiculos/${vehiculo}/reservar`).set('X-Usuario-Id', usuario);

// Filas extra del design.md
function RES(db: Db, usuario: string, vehiculo: string) {
  db.prepare(
    `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T1', ?, ?, '2026-12-01T08:10:00.000Z', '2026-12-01T08:20:00.000Z', 'ACTIVA')`,
  ).run(vehiculo, usuario);
  db.prepare(`UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = ?`).run(vehiculo);
}

function PRE(db: Db, usuario: string) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'B-001', ?, 'ST-01', NULL, '2026-12-01T08:00:00.000Z', NULL, NULL, 'EN_CURSO', 0)`,
  ).run(usuario);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO' WHERE id = 'B-001'`).run();
}

function BLOQ(db: Db) {
  const ins = db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES (?, ?, ?, 'u3', 'ST-01', 'ST-02', ?, ?, 360, 'FINALIZADO', 1)`,
  );
  ins.run('PRE-X1', 'BC-X001', 'B-020', '2026-11-25T03:00:00.000Z', '2026-11-25T09:00:00.000Z');
  ins.run('PRE-X2', 'BC-X002', 'B-021', '2026-11-30T03:00:00.000Z', '2026-11-30T09:00:00.000Z');
}

// Error de negocio: 409 con { code, message } y message no vacío (spec, Convenciones)
function esperarError409(res: request.Response, code: string) {
  expect(res.status).toBe(409);
  expect(res.body.code).toBe(code);
  expect(typeof res.body.message).toBe('string');
  expect(res.body.message.length).toBeGreaterThan(0);
}

describe('[US-6] Reservar un vehículo', () => {
  it('[US-6] CA1 reserva correcta de un patinete', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:10:00+01:00');
    // WHEN
    const res = await reservar(app, 'u1', 'P-002');
    // THEN
    expect(res.status).toBe(201);
    expect(typeof res.body.id).toBe('string');
    expect(res.body.id.length).toBeGreaterThan(0);
    expect(res.body.vehiculoId).toBe('P-002');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.estado).toBe('ACTIVA');
    expect(new Date(res.body.creadaEn).getTime()).toBe(new Date('2026-12-01T09:10:00+01:00').getTime());
    expect(new Date(res.body.expiraEn).getTime()).toBe(new Date('2026-12-01T09:20:00+01:00').getTime());
    const filas = db.prepare('SELECT * FROM reserva').all() as any[];
    expect(filas).toHaveLength(1);
    expect(filas[0].id).toBe(res.body.id);
    expect(filas[0].vehiculo_id).toBe('P-002');
    expect(filas[0].usuario_id).toBe('u1');
    expect(filas[0].estado).toBe('ACTIVA');
    expect(new Date(filas[0].creada_en).getTime()).toBe(new Date('2026-12-01T09:10:00+01:00').getTime());
    expect(new Date(filas[0].expira_en).getTime()).toBe(new Date('2026-12-01T09:20:00+01:00').getTime());
    const v = db.prepare(`SELECT estado FROM vehiculo WHERE id = 'P-002'`).get() as any;
    expect(v.estado).toBe('RESERVADO');
  });

  it('[US-6] CA2 fuera del horario de servicio', async () => {
    // GIVEN
    const { app } = montar('2026-12-01T22:05:00+01:00');
    // WHEN
    const res = await reservar(app, 'u1', 'B-003');
    // THEN
    esperarError409(res, 'FUERA_DE_SERVICIO');
  });

  it('[US-6] CA3 antes de abrir el servicio', async () => {
    // GIVEN
    const { app } = montar('2026-12-01T06:59:00+01:00');
    // WHEN
    const res = await reservar(app, 'u1', 'B-003');
    // THEN
    esperarError409(res, 'FUERA_DE_SERVICIO');
  });

  it('[US-6] CA4 límite de apertura del servicio', async () => {
    // GIVEN
    const { app } = montar('2026-12-01T07:00:00+01:00');
    // WHEN
    const res = await reservar(app, 'u1', 'B-003');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-003');
  });

  it('[US-6] CA5 vehículo averiado', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await reservar(app, 'u2', 'B-060');
    // THEN
    esperarError409(res, 'VEHICULO_NO_DISPONIBLE');
  });

  it('[US-6] CA6 vehículo ya reservado por otra persona', async () => {
    // GIVEN
    const { db, app } = montar();
    RES(db, 'u1', 'P-003');
    // WHEN
    const res = await reservar(app, 'u2', 'P-003');
    // THEN
    esperarError409(res, 'VEHICULO_NO_DISPONIBLE');
  });

  it('[US-6] CA7 usuario bloqueado', async () => {
    // GIVEN
    const { db, app } = montar();
    BLOQ(db);
    // WHEN
    const res = await reservar(app, 'u3', 'B-002');
    // THEN
    esperarError409(res, 'USUARIO_BLOQUEADO');
    const control = await reservar(app, 'u2', 'B-002');
    expect(control.status).toBe(201);
  });

  it('[US-6] CA8 ya tiene un préstamo en curso', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1');
    // WHEN
    const res = await reservar(app, 'u1', 'B-002');
    // THEN
    esperarError409(res, 'PRESTAMO_ACTIVO');
  });

  it('[US-6] CA9 ya tiene una reserva activa', async () => {
    // GIVEN
    const { db, app } = montar();
    RES(db, 'u1', 'P-002');
    // WHEN
    const res = await reservar(app, 'u1', 'B-002');
    // THEN
    esperarError409(res, 'PRESTAMO_ACTIVO');
  });

  it('[US-6] CA10 patinete con batería insuficiente', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await reservar(app, 'u1', 'P-018');
    // THEN
    esperarError409(res, 'BATERIA_INSUFICIENTE');
  });

  it('[US-6] CA11 patinete con batería en el límite', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await reservar(app, 'u1', 'P-017');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('P-017');
  });

  it('[US-6] CA12 la bici no tiene requisito de batería', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await reservar(app, 'u1', 'B-001');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-001');
  });

  it('[US-6] CA13 R1 antes que R2 y R4', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T22:05:00+01:00');
    PRE(db, 'u1');
    // WHEN
    const res = await reservar(app, 'u1', 'B-060');
    // THEN
    esperarError409(res, 'FUERA_DE_SERVICIO');
  });

  it('[US-6] CA14 R2 antes que R3, R4 y R5', async () => {
    // GIVEN
    const { db, app } = montar();
    BLOQ(db);
    PRE(db, 'u3');
    RES(db, 'u2', 'P-018');
    // WHEN
    const res = await reservar(app, 'u3', 'P-018');
    // THEN
    esperarError409(res, 'VEHICULO_NO_DISPONIBLE');
  });

  it('[US-6] CA15 límite de cierre del servicio', async () => {
    // GIVEN
    const { app } = montar('2026-12-01T22:00:00+01:00');
    // WHEN
    const res = await reservar(app, 'u1', 'B-003');
    // THEN
    esperarError409(res, 'FUERA_DE_SERVICIO');
  });
});

describe('[US-6] Funciones puras de reserva', () => {
  it('[US-6] unit dentroDeHorario respeta [07:00, 22:00) en Madrid', () => {
    expect(dentroDeHorario(new Date('2026-12-01T21:05:00Z'))).toBe(false);
    expect(dentroDeHorario(new Date('2026-12-01T05:59:00Z'))).toBe(false);
    expect(dentroDeHorario(new Date('2026-12-01T06:00:00Z'))).toBe(true);
    expect(dentroDeHorario(new Date('2026-12-01T21:00:00Z'))).toBe(false);
  });

  it('[US-6] unit calcularExpiracion suma 10 minutos', () => {
    expect(calcularExpiracion(new Date('2026-12-01T08:10:00Z')).toISOString()).toBe('2026-12-01T08:20:00.000Z');
  });

  it('[US-6] unit validarReserva devuelve el primer fallo en orden R1..R5 o null', () => {
    const now = new Date('2026-12-01T08:10:00Z');
    const ok = { estado: 'DISPONIBLE', tipo: 'PATINETE', bateria: 50 } as const;
    expect(
      validarReserva({ now, vehiculo: ok, usuarioBloqueado: false, tieneReservaOPrestamoActivo: false }),
    ).toBeNull();
    expect(
      validarReserva({
        now: new Date('2026-12-01T21:05:00Z'),
        vehiculo: { estado: 'AVERIADO', tipo: 'BICI', bateria: null },
        usuarioBloqueado: true,
        tieneReservaOPrestamoActivo: true,
      }),
    ).toBe('FUERA_DE_SERVICIO');
    expect(
      validarReserva({
        now,
        vehiculo: { estado: 'RESERVADO', tipo: 'PATINETE', bateria: 19 },
        usuarioBloqueado: true,
        tieneReservaOPrestamoActivo: true,
      }),
    ).toBe('VEHICULO_NO_DISPONIBLE');
    expect(
      validarReserva({
        now,
        vehiculo: { estado: 'DISPONIBLE', tipo: 'PATINETE', bateria: 19 },
        usuarioBloqueado: true,
        tieneReservaOPrestamoActivo: true,
      }),
    ).toBe('USUARIO_BLOQUEADO');
    expect(
      validarReserva({
        now,
        vehiculo: { estado: 'DISPONIBLE', tipo: 'PATINETE', bateria: 19 },
        usuarioBloqueado: false,
        tieneReservaOPrestamoActivo: true,
      }),
    ).toBe('PRESTAMO_ACTIVO');
    expect(
      validarReserva({
        now,
        vehiculo: { estado: 'DISPONIBLE', tipo: 'PATINETE', bateria: 19 },
        usuarioBloqueado: false,
        tieneReservaOPrestamoActivo: false,
      }),
    ).toBe('BATERIA_INSUFICIENTE');
  });

  it('[US-6] unit estaBloqueado con dos excesos recientes true y sin excesos false', () => {
    const now = new Date('2026-12-01T08:10:00Z');
    expect(estaBloqueado([new Date('2026-11-25T09:00:00Z'), new Date('2026-11-30T09:00:00Z')], now)).toBe(true);
    expect(estaBloqueado([], now)).toBe(false);
  });
});
