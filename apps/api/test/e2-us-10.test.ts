import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import {
  bateriaTrasDevolucion,
  superaLimite,
  prestamosAExceder,
} from '../src/domain/prestamos.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T09:50:00+01:00';
const ORIGEN: Record<string, string> = {
  'B-001': 'ST-01',
  'B-002': 'ST-01',
  'P-001': 'ST-01',
  'P-017': 'ST-06',
};

function montar(hora = RELOJ) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(hora));
  return { db, app };
}

function fila(db: Db, n: 1 | 2, vehiculo: string, usuario: string, inicio: string) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, NULL, 'EN_CURSO', 0)`,
  ).run(`PRE-T${n}`, `BC-T00${n}`, vehiculo, usuario, ORIGEN[vehiculo], inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculo);
}
const PRE = (db: Db, vehiculo: string, usuario: string, inicio: string) =>
  fila(db, 1, vehiculo, usuario, inicio);
const PRE2 = (db: Db, vehiculo: string, usuario: string, inicio: string) =>
  fila(db, 2, vehiculo, usuario, inicio);
const BAT = (db: Db, id: string, n: number) =>
  db.prepare(`UPDATE vehiculo SET bateria = ? WHERE id = ?`).run(n, id);

const devolver = (app: ReturnType<typeof createApp>, id: string, usuario: string) =>
  request(app)
    .post(`/api/prestamos/${id}/devolver`)
    .set('X-Usuario-Id', usuario)
    .send({ estacionId: 'ST-05' });
const mantenimiento = (app: ReturnType<typeof createApp>) =>
  request(app).post('/api/mantenimiento/ejecutar');

const prestamo = (db: Db, id: string) =>
  db.prepare(`SELECT * FROM prestamo WHERE id = ?`).get(id) as Record<string, unknown>;
const vehiculo = (db: Db, id: string) =>
  db.prepare(`SELECT * FROM vehiculo WHERE id = ?`).get(id) as Record<string, unknown>;

describe('[US-10] Batería y exceso de 4 h', () => {
  it('[US-10] CA1 la batería del patinete baja con el uso', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T08:20:00.000Z');
    PRE(db, 'P-017', 'u1', '2026-12-01T08:10:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.vehiculoId).toBe('P-017');
    expect(vehiculo(db, 'P-017').bateria).toBe(17);
  });

  it('[US-10] CA2 el descuento usa la parte entera', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T08:50:00.000Z');
    BAT(db, 'P-001', 50);
    PRE(db, 'P-001', 'u1', '2026-12-01T08:42:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(8);
    expect(vehiculo(db, 'P-001').bateria).toBe(48);
  });

  it('[US-10] CA2b parte entera en la función pura', () => {
    // GIVEN
    const bateria = 50;
    // WHEN
    const r = [0, 2, 3, 5, 6, 8].map((m) => bateriaTrasDevolucion('PATINETE', bateria, m));
    const bici = bateriaTrasDevolucion('BICI', null, 40);
    // THEN
    expect(r).toEqual([50, 50, 49, 49, 48, 48]);
    expect(bici).toBeNull();
  });

  it('[US-10] CA3 la batería no baja de 0', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T08:50:00.000Z');
    BAT(db, 'P-001', 2);
    PRE(db, 'P-001', 'u1', '2026-12-01T08:20:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(30);
    expect(vehiculo(db, 'P-001').bateria).toBe(0);
  });

  it('[US-10] CA4 la bici no cambia de batería', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T08:50:00.000Z');
    PRE(db, 'B-001', 'u1', '2026-12-01T08:10:00.000Z');
    PRE2(db, 'P-017', 'u2', '2026-12-01T08:20:00.000Z');
    // WHEN
    const r1 = await devolver(app, 'PRE-T1', 'u1');
    const r2 = await devolver(app, 'PRE-T2', 'u2');
    // THEN
    expect(r1.status).toBe(200);
    expect(r1.body.minutos).toBe(40);
    expect(vehiculo(db, 'B-001').bateria).toBeNull();
    expect(r2.status).toBe(200);
    expect(vehiculo(db, 'P-017').bateria).toBe(10);
  });

  it('[US-10] CA5 préstamo que supera las 4 h', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T12:30:00.000Z');
    PRE(db, 'B-001', 'u1', '2026-12-01T08:10:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(260);
    expect(res.body.estado).toBe('FINALIZADO');
    expect(res.body.excedido).toBe(true);
    expect(prestamo(db, 'PRE-T1').excedido).toBe(1);
  });

  it('[US-10] CA6 préstamo de exactamente 4 h no se excede', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T12:10:00.000Z');
    PRE(db, 'B-001', 'u1', '2026-12-01T08:10:00.000Z');
    PRE2(db, 'B-002', 'u2', '2026-12-01T08:09:59.999Z');
    // WHEN
    const r1 = await devolver(app, 'PRE-T1', 'u1');
    const r2 = await devolver(app, 'PRE-T2', 'u2');
    // THEN
    expect(r1.status).toBe(200);
    expect(r1.body.minutos).toBe(240);
    expect(r1.body.excedido).toBe(false);
    expect(r2.status).toBe(200);
    expect(r2.body.minutos).toBe(241);
    expect(r2.body.excedido).toBe(true);
  });

  it('[US-10] CA6b límite en la función pura', () => {
    // GIVEN
    const inicio = new Date('2026-12-01T08:10:00.000Z');
    // WHEN
    const r = [
      '2026-12-01T12:10:00.000Z',
      '2026-12-01T12:10:00.001Z',
      '2026-12-01T12:30:00.000Z',
    ].map((f) => superaLimite(inicio, new Date(f)));
    // THEN
    expect(r).toEqual([false, true, true]);
  });

  it('[US-10] CA7 préstamo corto no se excede', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T08:50:00.000Z');
    PRE(db, 'B-001', 'u1', '2026-12-01T08:10:00.000Z');
    PRE2(db, 'B-002', 'u2', '2026-12-01T04:30:00.000Z');
    // WHEN
    const r1 = await devolver(app, 'PRE-T1', 'u1');
    const r2 = await devolver(app, 'PRE-T2', 'u2');
    // THEN
    expect(r1.status).toBe(200);
    expect(r1.body.minutos).toBe(40);
    expect(r1.body.excedido).toBe(false);
    expect(r2.status).toBe(200);
    expect(r2.body.minutos).toBe(260);
    expect(r2.body.excedido).toBe(true);
  });

  it('[US-10] CA8 el mantenimiento marca el exceso sin esperar a la devolución', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T12:30:00.000Z');
    PRE(db, 'B-001', 'u1', '2026-12-01T08:10:00.000Z');
    // WHEN
    const res = await mantenimiento(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reservasCaducadas: [] });
    const p = prestamo(db, 'PRE-T1');
    expect(p.estado).toBe('EN_CURSO');
    expect(p.fin).toBeNull();
    expect(p.excedido).toBe(1);
    const v = vehiculo(db, 'B-001');
    expect(v.estado).toBe('EN_USO');
    expect(v.estacion_id).toBeNull();
  });

  it('[US-10] CA9 el mantenimiento no marca un préstamo dentro del límite', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T12:00:00.000Z');
    PRE(db, 'B-001', 'u1', '2026-12-01T08:10:00.000Z');
    PRE2(db, 'B-002', 'u2', '2026-12-01T04:30:00.000Z');
    // WHEN
    const res = await mantenimiento(app);
    // THEN
    expect(res.status).toBe(200);
    const p1 = prestamo(db, 'PRE-T1');
    expect(p1.excedido).toBe(0);
    expect(p1.estado).toBe('EN_CURSO');
    expect(prestamo(db, 'PRE-T2').excedido).toBe(1);
  });

  it('[US-10] CA9b límite en la función pura', () => {
    // GIVEN
    const prestamos = [
      { id: 'P-A', estado: 'EN_CURSO' as const, inicio: new Date('2026-12-01T08:10:00.000Z') },
      { id: 'P-B', estado: 'EN_CURSO' as const, inicio: new Date('2026-12-01T08:09:59.999Z') },
      { id: 'P-C', estado: 'FINALIZADO' as const, inicio: new Date('2026-12-01T04:00:00.000Z') },
    ];
    // WHEN
    const r = prestamosAExceder(prestamos, new Date('2026-12-01T12:10:00.000Z'));
    // THEN
    expect(r).toEqual(['P-B']);
  });
});
