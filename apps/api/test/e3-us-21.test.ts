import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { aplicarTope, totalPagadoDia } from '../src/domain/tarifas.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T08:50:00.000Z'; // 09:50 Madrid (UTC+1)

function montar(reloj: string = RELOJ) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(reloj));
  return { db, app };
}

// Filas PRE-T1 / PRE-T2 (EN_CURSO) del design.md
function PRE(db: Db, id: 'PRE-T1' | 'PRE-T2', usuarioId: string, vehiculoId: string, inicio: string) {
  const codigo = id === 'PRE-T1' ? 'BC-T001' : 'BC-T002';
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES (?, ?, ?, ?, 'ST-01', NULL, ?, NULL, NULL, 'EN_CURSO', 0, NULL, NULL, NULL)`,
  ).run(id, codigo, vehiculoId, usuarioId, inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculoId);
}

// Filas previas FINALIZADAS PRE-T0 / PRE-T0B del design.md
function PREVIA(
  db: Db,
  id: 'PRE-T0' | 'PRE-T0B' | 'PRE-T0C',
  usuarioId: string,
  importeCent: number,
  recargoCent: number,
  fin: string,
) {
  const codigo = id === 'PRE-T0' ? 'BC-T010' : id === 'PRE-T0B' ? 'BC-T011' : 'BC-T012';
  const inicio = new Date(new Date(fin).getTime() - 10 * 60000).toISOString();
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES (?, ?, 'B-003', ?, 'ST-01', 'ST-05', ?, ?, 10, 'FINALIZADO', 0, ?, ?, NULL)`,
  ).run(id, codigo, usuarioId, inicio, fin, importeCent, recargoCent);
}

const devolver = (app: ReturnType<typeof createApp>, id: 'PRE-T1' | 'PRE-T2', usuarioId: string) =>
  request(app)
    .post(`/api/prestamos/${id}/devolver`)
    .set('X-Usuario-Id', usuarioId)
    .send({ estacionId: 'ST-05' });

const fila = (db: Db, id: 'PRE-T1' | 'PRE-T2' = 'PRE-T1') =>
  db.prepare(`SELECT * FROM prestamo WHERE id = ?`).get(id) as Record<string, unknown>;

describe('[US-21] Aplicar el tope diario de tarifas', () => {
  it('[US-21] CA1 el importe se limita a lo que falta hasta el tope', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIA(db, 'PRE-T0', 'u1', 300, 0, '2026-12-01T06:30:00.000Z');
    PREVIA(db, 'PRE-T0B', 'u1', 200, 500, '2026-12-01T07:30:00.000Z');
    PRE(db, 'PRE-T1', 'u1', 'P-001', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.importeCent).toBe(100);
    expect(fila(db).importe_cent).toBe(100);
  });

  it('[US-21] CA1b el tope se aplica después del bono', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIA(db, 'PRE-T0', 'u2', 550, 0, '2026-12-01T06:30:00.000Z');
    PRE(db, 'PRE-T1', 'u2', 'P-001', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.importeCent).toBe(50);
    expect(res.body.bonoAplicado).toBe('PLUS');
  });

  it('[US-21] CA1c límites de `aplicarTope` y `totalPagadoDia` en la función pura', () => {
    // GIVEN
    const instante = new Date('2026-12-02T08:00:00.000Z');
    const prestamos = [
      { fin: new Date('2026-12-01T22:59:00.000Z'), importeCent: 300 },
      { fin: new Date('2026-12-01T23:00:00.000Z'), importeCent: 100 },
      { fin: new Date('2026-12-02T10:00:00.000Z'), importeCent: 40 },
      { fin: new Date('2026-12-02T09:00:00.000Z'), importeCent: null },
    ];
    // WHEN
    const topes = [
      aplicarTope(200, 500),
      aplicarTope(200, 600),
      aplicarTope(200, 700),
      aplicarTope(50, 500),
      aplicarTope(100, 0),
      aplicarTope(950, 0),
    ];
    const total = totalPagadoDia(prestamos, instante);
    // THEN
    expect(topes[0]).toBe(100);
    expect(topes[1]).toBe(0);
    expect(topes[2]).toBe(0);
    expect(topes[3]).toBe(50);
    expect(topes[4]).toBe(100);
    expect(topes[5]).toBe(600);
    expect(total).toBe(140);
  });

  it('[US-21] CA2 tope ya alcanzado', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIA(db, 'PRE-T0', 'u1', 600, 0, '2026-12-01T06:30:00.000Z');
    PRE(db, 'PRE-T1', 'u1', 'B-001', '2026-12-01T08:04:00.000Z');
    PRE(db, 'PRE-T2', 'u5', 'B-002', '2026-12-01T08:04:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    const control = await devolver(app, 'PRE-T2', 'u5');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(46);
    expect(res.body.importeCent).toBe(0);
    expect(fila(db).importe_cent).toBe(0);
    expect(control.status).toBe(200);
    expect(control.body.importeCent).toBe(100);
  });

  it('[US-21] CA3 cuenta el día de la devolución, no el de inicio', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T23:10:00.000Z');
    PREVIA(db, 'PRE-T0', 'u1', 600, 0, '2026-12-01T10:00:00.000Z');
    PREVIA(db, 'PRE-T0C', 'u5', 600, 0, '2026-12-01T23:05:00.000Z');
    PRE(db, 'PRE-T1', 'u1', 'B-001', '2026-12-01T22:24:00.000Z');
    PRE(db, 'PRE-T2', 'u5', 'B-002', '2026-12-01T22:24:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    const control = await devolver(app, 'PRE-T2', 'u5');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(46);
    expect(res.body.importeCent).toBe(100);
    expect(fila(db).importe_cent).toBe(100);
    expect(control.status).toBe(200);
    expect(control.body.importeCent).toBe(0);
  });
});
