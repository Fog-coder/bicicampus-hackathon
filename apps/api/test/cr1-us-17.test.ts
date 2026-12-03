import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { validarRecogida } from '../src/domain/recogida.js';

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:50:00+01:00'));
  return { db, app };
}

type Db = ReturnType<typeof openDb>;
type Fila = { estado: string; estacion_id: string | null; zona_id: string | null; bateria: number | null };

const fuera = (db: Db) =>
  db
    .prepare(
      `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01', bateria = 17 WHERE id = 'P-017'`,
    )
    .run();
const fila = (db: Db, id: string) =>
  db.prepare(`SELECT estado, estacion_id, zona_id, bateria FROM vehiculo WHERE id = ?`).get(id) as Fila;
const recoger = (app: ReturnType<typeof montar>['app'], id: string, usuario: string, body: object) =>
  request(app).post(`/api/vehiculos/${id}/recoger`).set('X-Usuario-Id', usuario).send(body);

describe('[US-17] Recoger un vehículo fuera de estación', () => {
  it('[US-17] CA1 recogida correcta', async () => {
    // GIVEN
    const { db, app } = montar();
    fuera(db);
    // WHEN
    const res = await recoger(app, 'P-017', 'u4', { estacionId: 'ST-02' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 'P-017',
      tipo: 'PATINETE',
      estacionId: 'ST-02',
      estado: 'DISPONIBLE',
      bateria: 17,
      zonaId: null,
    });
    const f = fila(db, 'P-017');
    expect(f.estado).toBe('DISPONIBLE');
    expect(f.estacion_id).toBe('ST-02');
    expect(f.zona_id).toBeNull();
    expect(f.bateria).toBe(17);
    const cat = await request(app).get('/api/vehiculos?tipo=PATINETE');
    const p = (cat.body as Array<{ id: string; estado: string; estacionId: string; reservable: boolean }>).find(
      (v) => v.id === 'P-017',
    )!;
    expect(p.estado).toBe('DISPONIBLE');
    expect(p.estacionId).toBe('ST-02');
    expect(p.reservable).toBe(false);
  });

  it('[US-17] CA2 un usuario normal no recoge', async () => {
    // GIVEN
    const { db, app } = montar();
    fuera(db);
    // WHEN
    const res = await recoger(app, 'P-017', 'u1', { estacionId: 'ST-02' });
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROL_NO_AUTORIZADO');
    expect(res.body.message.length).toBeGreaterThan(0);
    const f = fila(db, 'P-017');
    expect(f.estado).toBe('FUERA_DE_ESTACION');
    expect(f.estacion_id).toBeNull();
    expect(f.zona_id).toBe('Z-01');
    expect((await recoger(app, 'P-017', 'u4', { estacionId: 'ST-02' })).status).toBe(200);
  });

  it('[US-17] CA3 estación llena', async () => {
    // GIVEN
    const { db, app } = montar();
    fuera(db);
    const ins = db.prepare(
      `INSERT INTO vehiculo (id, tipo, estacion_id, estado, bateria) VALUES (?, 'BICI', 'ST-07', 'DISPONIBLE', NULL)`,
    );
    for (let i = 1; i <= 6; i++) ins.run(`B-90${i}`);
    // WHEN
    const res = await recoger(app, 'P-017', 'u4', { estacionId: 'ST-07' });
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ESTACION_LLENA');
    expect(res.body.message.length).toBeGreaterThan(0);
    const f = fila(db, 'P-017');
    expect(f.estado).toBe('FUERA_DE_ESTACION');
    expect(f.estacion_id).toBeNull();
    expect(f.zona_id).toBe('Z-01');
    expect((await recoger(app, 'P-017', 'u4', { estacionId: 'ST-02' })).status).toBe(200);
  });

  it('[US-17] CA3b límite del dock libre en la función pura', () => {
    // GIVEN
    const base = { rol: 'OPERARIO' as const, estadoVehiculo: 'FUERA_DE_ESTACION' as const, estacion: { activa: true } };
    // WHEN
    const uno = validarRecogida({ ...base, docksLibres: 1 });
    const cero = validarRecogida({ ...base, docksLibres: 0 });
    // THEN
    expect(uno).toBeNull();
    expect(cero).toBe('ESTACION_LLENA');
  });

  it('[US-17] CA4 estación no operativa', async () => {
    // GIVEN
    const { db, app } = montar();
    fuera(db);
    // WHEN
    const res = await recoger(app, 'P-017', 'u4', { estacionId: 'ST-09' });
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ESTACION_NO_OPERATIVA');
    expect(res.body.message.length).toBeGreaterThan(0);
    const f = fila(db, 'P-017');
    expect(f.estado).toBe('FUERA_DE_ESTACION');
    expect(f.estacion_id).toBeNull();
    expect((await recoger(app, 'P-017', 'u4', { estacionId: 'ST-02' })).status).toBe(200);
  });

  it('[US-17] CA5 sin estacionId', async () => {
    // GIVEN
    const { db, app } = montar();
    fuera(db);
    // WHEN
    const res = await recoger(app, 'P-017', 'u4', {});
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(fila(db, 'P-017').estado).toBe('FUERA_DE_ESTACION');
    expect((await recoger(app, 'P-017', 'u4', { estacionId: 'ST-02' })).status).toBe(200);
  });

  it('[US-17] CA6 vehículo que no está fuera de estación', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const r1 = await recoger(app, 'P-017', 'u4', { estacionId: 'ST-02' });
    const r2 = await recoger(app, 'B-060', 'u4', { estacionId: 'ST-02' });
    // THEN
    for (const r of [r1, r2]) {
      expect(r.status).toBe(409);
      expect(r.body.code).toBe('VEHICULO_NO_DISPONIBLE');
      expect(r.body.message.length).toBeGreaterThan(0);
    }
    const p = fila(db, 'P-017');
    expect(p.estado).toBe('DISPONIBLE');
    expect(p.estacion_id).toBe('ST-06');
    expect(fila(db, 'B-060').estado).toBe('AVERIADO');
    fuera(db);
    expect((await recoger(app, 'P-017', 'u4', { estacionId: 'ST-02' })).status).toBe(200);
  });

  it('[US-17] CA7 orden en la función pura y cuerpo antes que rol', async () => {
    // GIVEN
    const { db, app } = montar();
    fuera(db);
    // WHEN
    const res = await recoger(app, 'P-017', 'u1', {});
    const a = validarRecogida({ rol: 'USUARIO', estadoVehiculo: 'DISPONIBLE', estacion: null, docksLibres: 0 });
    const b = validarRecogida({
      rol: 'OPERARIO',
      estadoVehiculo: 'DISPONIBLE',
      estacion: { activa: false },
      docksLibres: 0,
    });
    const c = validarRecogida({
      rol: 'OPERARIO',
      estadoVehiculo: 'FUERA_DE_ESTACION',
      estacion: { activa: false },
      docksLibres: 0,
    });
    const d = validarRecogida({
      rol: 'OPERARIO',
      estadoVehiculo: 'FUERA_DE_ESTACION',
      estacion: { activa: true },
      docksLibres: 0,
    });
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(a).toBe('ROL_NO_AUTORIZADO');
    expect(b).toBe('VEHICULO_NO_DISPONIBLE');
    expect(c).toBe('ESTACION_NO_OPERATIVA');
    expect(d).toBe('ESTACION_LLENA');
  });
});
