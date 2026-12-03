import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { calcularImporteBase } from '../src/domain/tarifas.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T08:50:00.000Z'; // 09:50 Madrid (UTC+1)

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(RELOJ));
  return { db, app };
}

const devolver = (app: ReturnType<typeof createApp>) =>
  request(app)
    .post('/api/prestamos/PRE-T1/devolver')
    .set('X-Usuario-Id', 'u1')
    .send({ estacionId: 'ST-05' });

// Fila PRE-T1 del design.md
function PRE(db: Db, vehiculoId: string, inicio: string) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES ('PRE-T1', 'BC-T001', ?, 'u1', 'ST-01', NULL, ?, NULL, NULL, 'EN_CURSO', 0, NULL, NULL, NULL)`,
  ).run(vehiculoId, inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculoId);
}

const prestamo = (db: Db) =>
  db.prepare(`SELECT * FROM prestamo WHERE id = 'PRE-T1'`).get() as Record<string, unknown>;

describe('[US-19] Calcular el importe del préstamo al devolver', () => {
  it('[US-19] CA1 bici dentro de los 30 minutos gratis', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'B-001', '2026-12-01T08:20:00.000Z');
    // WHEN
    const res = await devolver(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(30);
    expect(res.body.importeCent).toBe(0);
    expect(res.body.recargoCent).toBe(0);
    expect(res.body.bonoAplicado).toBeNull();
    const p = prestamo(db);
    expect(p.importe_cent).toBe(0);
    expect(p.recargo_cent).toBe(0);
    expect(p.bono_aplicado).toBeNull();
    // THEN (control con 31 minutos en el mismo endpoint)
    const control = montar();
    PRE(control.db, 'B-001', '2026-12-01T08:19:00.000Z');
    const resControl = await devolver(control.app);
    expect(resControl.status).toBe(200);
    expect(resControl.body.importeCent).toBe(50);
  });

  it('[US-19] CA2 primer bloque de bici', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'B-001', '2026-12-01T08:19:00.000Z');
    // WHEN
    const res = await devolver(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(31);
    expect(res.body.importeCent).toBe(50);
    expect(prestamo(db).importe_cent).toBe(50);
  });

  it('[US-19] CA3 varios bloques de bici', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'B-001', '2026-12-01T08:04:00.000Z');
    // WHEN
    const res = await devolver(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(46);
    expect(res.body.importeCent).toBe(100);
    expect(prestamo(db).importe_cent).toBe(100);
  });

  it('[US-19] CA3b límites de bloque en la función pura', () => {
    // GIVEN
    const minutos = [0, 30, 31, 45, 46, 60, 61];
    // WHEN
    const importes = minutos.map((m) => calcularImporteBase('BICI', m));
    // THEN
    expect(importes[0]).toBe(0);
    expect(importes[1]).toBe(0);
    expect(importes[2]).toBe(50);
    expect(importes[3]).toBe(50);
    expect(importes[4]).toBe(100);
    expect(importes[5]).toBe(100);
    expect(importes[6]).toBe(150);
  });

  it('[US-19] CA4 los segundos se redondean hacia arriba antes de tarificar', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'B-001', '2026-12-01T08:19:59.000Z');
    // WHEN
    const res = await devolver(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(31);
    expect(res.body.importeCent).toBe(50);
  });

  it('[US-19] CA5 patinete', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'P-001', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.importeCent).toBe(200);
    expect(res.body.recargoCent).toBe(0);
    expect(res.body.bonoAplicado).toBeNull();
    expect(prestamo(db).importe_cent).toBe(200);
  });

  it('[US-19] CA5b patinete en la función pura', () => {
    // GIVEN
    const minutos = [1, 10, 60];
    // WHEN
    const importes = minutos.map((m) => calcularImporteBase('PATINETE', m));
    // THEN
    expect(importes[0]).toBe(65);
    expect(importes[1]).toBe(200);
    expect(importes[2]).toBe(950);
  });
});
