import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

type Db = ReturnType<typeof openDb>;

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:50:00+01:00'));
  return { db, app };
}

// Filas extra del design.md
function PRE_T1(db: Db) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-7K3Q', 'B-001', 'u1', 'ST-01', NULL, '2026-12-01T08:10:00.000Z', NULL, NULL, 'EN_CURSO', 0)`,
  ).run();
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'B-001'`).run();
}

function PRE_T0(db: Db) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T0', 'BC-T000', 'B-002', 'u1', 'ST-01', 'ST-05', '2026-12-01T06:00:00.000Z', '2026-12-01T06:30:00.000Z', 30, 'FINALIZADO', 0)`,
  ).run();
}

const enCurso = (app: ReturnType<typeof createApp>, usuario?: string) => {
  const r = request(app).get('/api/prestamos/en-curso');
  return usuario === undefined ? r : r.set('X-Usuario-Id', usuario);
};

describe('[US-11] Acciones de vehículo desde la pantalla (GET /api/prestamos/en-curso)', () => {
  it('[US-11] CA5a hay un préstamo en curso', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE_T1(db);
    // WHEN
    const res = await enCurso(app, 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.prestamo).toEqual({
      id: 'PRE-T1',
      codigo: 'BC-7K3Q',
      vehiculoId: 'B-001',
      usuarioId: 'u1',
      estacionOrigenId: 'ST-01',
      estacionDestinoId: null,
      inicio: '2026-12-01T08:10:00.000Z',
      fin: null,
      minutos: null,
      estado: 'EN_CURSO',
      excedido: false,
    });
    const control = await enCurso(app, 'u2');
    expect(control.status).toBe(200);
    expect(control.body).toEqual({ prestamo: null });
  });

  it('[US-11] CA5b no hay préstamo en curso', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await enCurso(app, 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ prestamo: null });
    PRE_T1(db);
    const control = await enCurso(app, 'u1');
    expect(control.status).toBe(200);
    expect(control.body.prestamo.id).toBe('PRE-T1');
  });

  it('[US-11] CA5c no devuelve préstamos finalizados', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE_T0(db);
    PRE_T1(db);
    // WHEN
    const res = await enCurso(app, 'u1');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.prestamo.id).toBe('PRE-T1');
    expect(res.body.prestamo.estado).toBe('EN_CURSO');
    db.prepare(
      `UPDATE prestamo SET estado = 'FINALIZADO', fin = '2026-12-01T08:50:00.000Z', minutos = 40 WHERE id = 'PRE-T1'`,
    ).run();
    const despues = await enCurso(app, 'u1');
    expect(despues.status).toBe(200);
    expect(despues.body).toEqual({ prestamo: null });
  });

  it('[US-11] CA5d cabecera ausente o usuario desconocido', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE_T1(db);
    // WHEN
    const sinCabecera = await enCurso(app);
    const desconocido = await enCurso(app, 'u99');
    // THEN
    for (const res of [sinCabecera, desconocido]) {
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(typeof res.body.message).toBe('string');
      expect(res.body.message.length).toBeGreaterThan(0);
    }
    const control = await enCurso(app, 'u1');
    expect(control.status).toBe(200);
    expect(control.body.prestamo.id).toBe('PRE-T1');
  });
});
