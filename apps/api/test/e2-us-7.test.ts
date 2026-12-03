import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { generarCodigoPrestamo, validarDesbloqueo } from '../src/domain/prestamos.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T09:10:00+01:00';

function montar(hora = RELOJ) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(hora));
  return { db, app };
}

const desbloquear = (app: ReturnType<typeof createApp>, usuario: string, vehiculo: string) =>
  request(app).post(`/api/vehiculos/${vehiculo}/desbloquear`).set('X-Usuario-Id', usuario);

// Filas extra del design.md
function RES(db: Db, usuario: string, vehiculo: string) {
  db.prepare(
    `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T1', ?, ?, '2026-12-01T08:10:00.000Z', '2026-12-01T08:20:00.000Z', 'ACTIVA')`,
  ).run(vehiculo, usuario);
  db.prepare(`UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = ?`).run(vehiculo);
}

function RESC(db: Db, usuario: string, vehiculo: string) {
  db.prepare(
    `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T1', ?, ?, '2026-12-01T08:10:00.000Z', '2026-12-01T08:20:00.000Z', 'CADUCADA')`,
  ).run(vehiculo, usuario);
}

function RES2(db: Db) {
  db.prepare(
    `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T2', 'P-002', 'u2', '2026-12-01T08:22:00.000Z', '2026-12-01T08:32:00.000Z', 'ACTIVA')`,
  ).run();
  db.prepare(`UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = 'P-002'`).run();
}

function USO2(db: Db) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T2', 'BC-T002', 'P-002', 'u2', 'ST-01', 'ST-01', '2026-12-01T08:21:00.000Z', '2026-12-01T08:24:00.000Z', 3, 'FINALIZADO', 0)`,
  ).run();
}

function PRE(db: Db, usuario: string) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'B-001', ?, 'ST-01', NULL, '2026-12-01T08:00:00.000Z', NULL, NULL, 'EN_CURSO', 0)`,
  ).run(usuario);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'B-001'`).run();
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

const vehiculoDe = (db: Db, id: string) =>
  db.prepare('SELECT estado, estacion_id FROM vehiculo WHERE id = ?').get(id) as any;
const reservaDe = (db: Db, id: string) => db.prepare('SELECT estado FROM reserva WHERE id = ?').get(id) as any;
const prestamos = (db: Db) => db.prepare('SELECT * FROM prestamo').all() as any[];

describe('[US-7] Desbloquear un vehículo', () => {
  it('[US-7] CA1 desbloqueo directo desde DISPONIBLE', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:10:00+01:00');
    // WHEN
    const res = await desbloquear(app, 'u1', 'B-001');
    // THEN
    expect(res.status).toBe(201);
    expect(typeof res.body.id).toBe('string');
    expect(res.body.id.length).toBeGreaterThan(0);
    expect(res.body.codigo).toMatch(/^BC-[A-Z0-9]{4}$/);
    expect(res.body.vehiculoId).toBe('B-001');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.estacionOrigenId).toBe('ST-01');
    expect(res.body.estacionDestinoId).toBeNull();
    expect(new Date(res.body.inicio).getTime()).toBe(new Date('2026-12-01T09:10:00+01:00').getTime());
    expect(res.body.fin).toBeNull();
    expect(res.body.minutos).toBeNull();
    expect(res.body.estado).toBe('EN_CURSO');
    expect(res.body.excedido).toBe(false);
    const filas = prestamos(db);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      id: res.body.id,
      codigo: res.body.codigo,
      vehiculo_id: 'B-001',
      usuario_id: 'u1',
      estacion_origen_id: 'ST-01',
      estacion_destino_id: null,
      inicio: '2026-12-01T08:10:00.000Z',
      fin: null,
      minutos: null,
      estado: 'EN_CURSO',
      excedido: 0,
      importe_cent: null,
      recargo_cent: null,
      bono_aplicado: null,
    });
    const v = vehiculoDe(db, 'B-001');
    expect(v.estado).toBe('EN_USO');
    expect(v.estacion_id).toBeNull();
  });

  it('[US-7] CA2 desbloquear la propia reserva', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:15:00+01:00');
    RES(db, 'u1', 'P-002');
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-002');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('P-002');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.estacionOrigenId).toBe('ST-01');
    expect(res.body.estado).toBe('EN_CURSO');
    const filas = prestamos(db);
    expect(filas).toHaveLength(1);
    expect(filas[0].vehiculo_id).toBe('P-002');
    expect(filas[0].usuario_id).toBe('u1');
    const v = vehiculoDe(db, 'P-002');
    expect(v.estado).toBe('EN_USO');
    expect(v.estacion_id).toBeNull();
    expect(reservaDe(db, 'RES-T1').estado).toBe('CONSUMIDA');
  });

  it('[US-7] CA3 vehículo reservado por otra persona', async () => {
    // GIVEN
    const { db, app } = montar();
    RES(db, 'u1', 'P-003');
    // WHEN
    const res = await desbloquear(app, 'u2', 'P-003');
    // THEN
    esperarError409(res, 'VEHICULO_NO_DISPONIBLE');
    expect(reservaDe(db, 'RES-T1').estado).toBe('ACTIVA');
    expect(vehiculoDe(db, 'P-003').estado).toBe('RESERVADO');
  });

  it('[US-7] CA4 vehículo averiado', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await desbloquear(app, 'u2', 'B-060');
    // THEN
    esperarError409(res, 'VEHICULO_NO_DISPONIBLE');
  });

  it('[US-7] CA5 vehículo en uso', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1');
    // WHEN
    const res = await desbloquear(app, 'u2', 'B-001');
    // THEN
    esperarError409(res, 'VEHICULO_NO_DISPONIBLE');
  });

  it('[US-7] CA6 fuera del horario de servicio', async () => {
    // GIVEN
    const { app } = montar('2026-12-01T22:05:00+01:00');
    // WHEN
    const res = await desbloquear(app, 'u1', 'B-003');
    // THEN
    esperarError409(res, 'FUERA_DE_SERVICIO');
  });

  it('[US-7] CA7 usuario bloqueado', async () => {
    // GIVEN
    const { db, app } = montar();
    BLOQ(db);
    // WHEN
    const res = await desbloquear(app, 'u3', 'B-002');
    // THEN
    esperarError409(res, 'USUARIO_BLOQUEADO');
    const control = await desbloquear(app, 'u2', 'B-002');
    expect(control.status).toBe(201);
  });

  it('[US-7] CA8 ya tiene un préstamo en curso', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1');
    // WHEN
    const res = await desbloquear(app, 'u1', 'B-002');
    // THEN
    esperarError409(res, 'PRESTAMO_ACTIVO');
  });

  it('[US-7] CA9 ya tiene otra reserva activa', async () => {
    // GIVEN
    const { db, app } = montar();
    RES(db, 'u1', 'P-002');
    // WHEN
    const res = await desbloquear(app, 'u1', 'B-002');
    // THEN
    esperarError409(res, 'PRESTAMO_ACTIVO');
    expect(reservaDe(db, 'RES-T1').estado).toBe('ACTIVA');
    expect(vehiculoDe(db, 'B-002').estado).toBe('DISPONIBLE');
  });

  it('[US-7] CA10 patinete con batería insuficiente', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-018');
    // THEN
    esperarError409(res, 'BATERIA_INSUFICIENTE');
  });

  it('[US-7] CA11 patinete con batería en el límite', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-017');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('P-017');
    expect(res.body.estado).toBe('EN_CURSO');
  });

  it('[US-7] CA12 reserva vencida sin que haya corrido el mantenimiento', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:21:00+01:00');
    RES(db, 'u1', 'P-002');
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-002');
    // THEN
    esperarError409(res, 'RESERVA_CADUCADA');
    expect(reservaDe(db, 'RES-T1').estado).toBe('ACTIVA');
    expect(vehiculoDe(db, 'P-002').estado).toBe('RESERVADO');
    expect(prestamos(db)).toHaveLength(0);
  });

  it('[US-7] CA13 R1 antes que R4 y R5', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T22:05:00+01:00');
    PRE(db, 'u1');
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-018');
    // THEN
    esperarError409(res, 'FUERA_DE_SERVICIO');
  });

  it('[US-7] CA14 dos desbloqueos de usuarios distintos dan códigos distintos', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:10:00+01:00');
    // WHEN
    const r1 = await desbloquear(app, 'u1', 'B-001');
    const r2 = await desbloquear(app, 'u2', 'B-002');
    // THEN
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r1.body.codigo).toMatch(/^BC-[A-Z0-9]{4}$/);
    expect(r2.body.codigo).toMatch(/^BC-[A-Z0-9]{4}$/);
    expect(r1.body.codigo).not.toBe(r2.body.codigo);
    const filas = prestamos(db);
    expect(filas).toHaveLength(2);
    expect(filas.map((f) => f.codigo).sort()).toEqual([r1.body.codigo, r2.body.codigo].sort());
  });

  it('[US-7] CA15 desbloquear tras el mantenimiento', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:21:00+01:00');
    RESC(db, 'u1', 'P-002');
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-002');
    // THEN
    esperarError409(res, 'RESERVA_CADUCADA');
    expect(reservaDe(db, 'RES-T1').estado).toBe('CADUCADA');
    expect(vehiculoDe(db, 'P-002').estado).toBe('DISPONIBLE');
    expect(prestamos(db)).toHaveLength(0);
  });

  it('[US-7] CA16 control: otra persona reserva tras la caducidad', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:23:00+01:00');
    RESC(db, 'u1', 'P-002');
    RES2(db);
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-002');
    // THEN
    esperarError409(res, 'VEHICULO_NO_DISPONIBLE');
    const control = await desbloquear(app, 'u2', 'P-002');
    expect(control.status).toBe(201);
    expect(control.body.usuarioId).toBe('u2');
    expect(reservaDe(db, 'RES-T2').estado).toBe('CONSUMIDA');
  });

  it('[US-7] CA17 control: otra persona usó el vehículo tras la caducidad', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:25:00+01:00');
    RESC(db, 'u1', 'P-002');
    USO2(db);
    // WHEN
    const res = await desbloquear(app, 'u1', 'P-002');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('P-002');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.estado).toBe('EN_CURSO');
    const filas = prestamos(db);
    expect(filas).toHaveLength(2);
    expect(filas.map((f) => f.id)).toContain('PRE-T2');
    expect(filas.map((f) => f.usuario_id).sort()).toEqual(['u1', 'u2']);
    expect(reservaDe(db, 'RES-T1').estado).toBe('CADUCADA');
  });
});

describe('[US-7] Funciones puras de desbloqueo', () => {
  it('[US-7] CA12b límite de caducidad en la función pura', () => {
    // GIVEN
    const base = {
      vehiculo: { estado: 'RESERVADO', tipo: 'PATINETE', bateria: 96 },
      reservaPropia: { expiraEn: new Date('2026-12-01T08:20:00Z') },
      reservaCaducadaPropia: false,
      usuarioBloqueado: false,
      tieneOtraReservaOPrestamoActivo: false,
    } as const;
    // WHEN
    const antes = validarDesbloqueo({ ...base, now: new Date('2026-12-01T08:19:59.999Z') });
    const justo = validarDesbloqueo({ ...base, now: new Date('2026-12-01T08:20:00.000Z') });
    // THEN
    expect(antes).toBeNull();
    expect(justo).toBe('RESERVA_CADUCADA');
  });

  it('[US-7] CA14b reintento ante colisión en la función pura', () => {
    // GIVEN
    const secuencia = (valores: number[]) => {
      let i = 0;
      return (_max: number) => valores[i++];
    };
    // WHEN
    const colision = generarCodigoPrestamo((c) => c === 'BC-AAAA', secuencia([0, 0, 0, 0, 0, 0, 0, 1]));
    const control = generarCodigoPrestamo(() => false, secuencia([26, 27, 28, 29]));
    // THEN
    expect(colision).toBe('BC-AAAB');
    expect(control).toBe('BC-0123');
  });
});
