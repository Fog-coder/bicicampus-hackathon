import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { calcularRecargo } from '../src/domain/tarifas.js';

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

// Fila previa FINALIZADA PRE-T0 del design.md (CA2)
function PREVIA_T0(db: Db) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES ('PRE-T0', 'BC-T010', 'B-003', 'u1', 'ST-01', 'ST-05', '2026-12-01T02:10:00.000Z', '2026-12-01T06:30:00.000Z', 260, 'FINALIZADO', 1, 300, 500, NULL)`,
  ).run();
}

const devolver = (app: ReturnType<typeof createApp>, id: 'PRE-T1' | 'PRE-T2', usuarioId: string) =>
  request(app)
    .post(`/api/prestamos/${id}/devolver`)
    .set('X-Usuario-Id', usuarioId)
    .send({ estacionId: 'ST-05' });

const fila = (db: Db, id: 'PRE-T1' | 'PRE-T2' = 'PRE-T1') =>
  db.prepare(`SELECT * FROM prestamo WHERE id = ?`).get(id) as Record<string, unknown>;

describe('[US-22] Aplicar recargo por exceso de uso', () => {
  it('[US-22] CA1 recargo sobre el importe topado (R4)', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'PRE-T1', 'u1', 'B-001', '2026-12-01T04:30:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(260);
    expect(res.body.excedido).toBe(true);
    expect(res.body.importeCent).toBe(600);
    expect(res.body.recargoCent).toBe(500);
    expect(res.body.totalCent).toBe(1100);
    expect(fila(db).importe_cent).toBe(600);
    expect(fila(db).recargo_cent).toBe(500);
  });

  it('[US-22] CA3 sin exceso no hay recargo', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'PRE-T1', 'u1', 'B-001', '2026-12-01T08:04:00.000Z');
    PRE(db, 'PRE-T2', 'u5', 'B-002', '2026-12-01T04:30:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    const control = await devolver(app, 'PRE-T2', 'u5');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(46);
    expect(res.body.excedido).toBe(false);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.recargoCent).toBe(0);
    expect(res.body.totalCent).toBe(100);
    expect(fila(db).recargo_cent).toBe(0);
    expect(control.status).toBe(200);
    expect(control.body.recargoCent).toBe(500);
    expect(control.body.totalCent).toBe(1100);
  });

  it('[US-22] CA3b el límite de 4 h no recarga y 4 h 1 min sí', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'PRE-T1', 'u1', 'B-001', '2026-12-01T04:50:00.000Z');
    PRE(db, 'PRE-T2', 'u5', 'B-002', '2026-12-01T04:49:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    const res2 = await devolver(app, 'PRE-T2', 'u5');
    // THEN
    expect(fila(db, 'PRE-T1').estado).toBe('FINALIZADO');
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(240);
    expect(res.body.excedido).toBe(false);
    expect(res.body.importeCent).toBe(600);
    expect(res.body.recargoCent).toBe(0);
    expect(res.body.totalCent).toBe(600);
    expect(res2.status).toBe(200);
    expect(res2.body.minutos).toBe(241);
    expect(res2.body.excedido).toBe(true);
    expect(res2.body.importeCent).toBe(600);
    expect(res2.body.recargoCent).toBe(500);
    expect(res2.body.totalCent).toBe(1100);
  });

  it('[US-22] CA3c `calcularRecargo` en la función pura', () => {
    // GIVEN
    // la función pura calcularRecargo
    // WHEN
    const conExceso = calcularRecargo(true);
    const sinExceso = calcularRecargo(false);
    // THEN
    expect(conExceso).toBe(500);
    expect(sinExceso).toBe(0);
  });

  it('[US-22] CA2 el recargo no cuenta para el tope (R4)', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIA_T0(db);
    PRE(db, 'PRE-T1', 'u1', 'P-001', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.excedido).toBe(false);
    expect(res.body.importeCent).toBe(200);
    expect(res.body.recargoCent).toBe(0);
    expect(res.body.totalCent).toBe(200);
    expect(fila(db).importe_cent).toBe(200);
    expect(fila(db).recargo_cent).toBe(0);
  });
});
