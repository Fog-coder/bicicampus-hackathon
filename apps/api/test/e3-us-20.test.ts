import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T08:50:00.000Z'; // 09:50 Madrid (UTC+1)

function montar(reloj: string = RELOJ) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(reloj));
  return { db, app };
}

// Filas PRE-T1 / PRE-T2 del design.md
function PRE(db: Db, id: 'PRE-T1' | 'PRE-T2', usuarioId: string, vehiculoId: string, inicio: string) {
  const codigo = id === 'PRE-T1' ? 'BC-T001' : 'BC-T002';
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES (?, ?, ?, ?, 'ST-01', NULL, ?, NULL, NULL, 'EN_CURSO', 0, NULL, NULL, NULL)`,
  ).run(id, codigo, vehiculoId, usuarioId, inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculoId);
}

function BONO_T1(db: Db) {
  db.prepare(
    `INSERT INTO bono (id, usuario_id, tipo, desde, hasta) VALUES ('BON-T1', 'u1', 'BASICO', '2026-11-20', '2026-12-19')`,
  ).run();
}

const devolver = (app: ReturnType<typeof createApp>, id: 'PRE-T1' | 'PRE-T2', usuarioId: string) =>
  request(app)
    .post(`/api/prestamos/${id}/devolver`)
    .set('X-Usuario-Id', usuarioId)
    .send({ estacionId: 'ST-05' });

const fila = (db: Db, id: 'PRE-T1' | 'PRE-T2' = 'PRE-T1') =>
  db.prepare(`SELECT * FROM prestamo WHERE id = ?`).get(id) as Record<string, unknown>;

describe('[US-20] Aplicar el bono vigente al importe del préstamo', () => {
  it('[US-20] CA1 Bono Plus en bici', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'PRE-T1', 'u2', 'B-001', '2026-12-01T07:20:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(90);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.bonoAplicado).toBe('PLUS');
    const p = fila(db);
    expect(p.importe_cent).toBe(100);
    expect(p.bono_aplicado).toBe('PLUS');
  });

  it('[US-20] CA2 Bono Plus en patinete', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'PRE-T1', 'u2', 'P-001', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.bonoAplicado).toBe('PLUS');
  });

  it('[US-20] CA3 Bono Básico en bici', async () => {
    // GIVEN
    const { db, app } = montar();
    BONO_T1(db);
    PRE(db, 'PRE-T1', 'u1', 'B-001', '2026-12-01T07:50:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(60);
    expect(res.body.importeCent).toBe(0);
    expect(res.body.bonoAplicado).toBe('BASICO');
  });

  it('[US-20] CA4 Bono Básico no cambia el patinete', async () => {
    // GIVEN
    const { db, app } = montar();
    BONO_T1(db);
    PRE(db, 'PRE-T1', 'u1', 'P-001', '2026-12-01T08:40:00.000Z');
    PRE(db, 'PRE-T2', 'u2', 'P-002', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u1');
    const control = await devolver(app, 'PRE-T2', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.importeCent).toBe(200);
    expect(res.body.bonoAplicado).toBe('BASICO');
    expect(control.status).toBe(200);
    expect(control.body.importeCent).toBe(100);
    expect(control.body.bonoAplicado).toBe('PLUS');
  });

  it('[US-20] CA5 bono caducado', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'PRE-T1', 'u3', 'B-001', '2026-12-01T07:50:00.000Z');
    PRE(db, 'PRE-T2', 'u2', 'B-002', '2026-12-01T07:50:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u3');
    const control = await devolver(app, 'PRE-T2', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.bonoAplicado).toBeNull();
    expect(fila(db).bono_aplicado).toBeNull();
    expect(control.status).toBe(200);
    expect(control.body.importeCent).toBe(0);
    expect(control.body.bonoAplicado).toBe('PLUS');
  });

  it('[US-20] CA6 manda el bono vigente al inicio, no a la devolución', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-15T00:20:00.000Z');
    PRE(db, 'PRE-T1', 'u2', 'B-001', '2026-12-14T22:50:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(90);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.bonoAplicado).toBe('PLUS');
  });

  it('[US-20] CA7 el bono cubre desde `desde` hasta `hasta`, ambos incluidos', async () => {
    // GIVEN
    const { db, app } = montar('2026-11-15T01:00:00.000Z');
    PRE(db, 'PRE-T1', 'u2', 'B-001', '2026-11-14T23:30:00.000Z');
    PRE(db, 'PRE-T2', 'u2', 'B-002', '2026-11-14T22:59:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u2');
    const control = await devolver(app, 'PRE-T2', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.bonoAplicado).toBe('PLUS');
    expect(res.body.importeCent).toBe(100);
    expect(control.status).toBe(200);
    expect(control.body.bonoAplicado).toBeNull();
    expect(control.body.importeCent).toBe(350);
  });

  it('[US-20] CA8 redondeo del descuento al céntimo, .5 hacia arriba', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'PRE-T1', 'u2', 'P-001', '2026-12-01T08:39:00.000Z');
    // WHEN
    const res = await devolver(app, 'PRE-T1', 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(11);
    expect(res.body.importeCent).toBe(108);
    expect(res.body.bonoAplicado).toBe('PLUS');
    expect(fila(db).importe_cent).toBe(108);
  });
});
