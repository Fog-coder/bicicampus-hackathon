import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

function montar() {
  const db = openDb(':memory:');
  seed(db);
  return createApp(db, () => new Date('2026-12-01T09:50:00+01:00'));
}

type App = ReturnType<typeof createApp>;
const crear = (app: App, usuario: string | null, body: object) => {
  const r = request(app).post('/api/zonas');
  if (usuario) r.set('X-Usuario-Id', usuario);
  return r.send(body);
};
const PLAZA = { nombre: 'Plaza Norte', tipo: 'LIBRE' };

describe('[US-12] Crear zonas', () => {
  it('[US-12] CA1 datos semilla de zonas', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await request(app).get('/api/zonas');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body).toContainEqual({ id: 'Z-01', nombre: 'Explanada del Ágora', tipo: 'LIBRE' });
    expect(res.body).toContainEqual({ id: 'Z-02', nombre: 'Paseo peatonal del Rectorado', tipo: 'PROHIBIDA' });
    expect(res.body).toContainEqual({ id: 'Z-03', nombre: 'Aparcamiento ETSID', tipo: 'LIBRE' });
  });

  it('[US-12] CA2 el gestor crea una zona', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await crear(app, 'u5', PLAZA);
    // THEN
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 'Z-04', nombre: 'Plaza Norte', tipo: 'LIBRE' });
    const lista = await request(app).get('/api/zonas');
    expect(lista.body).toHaveLength(4);
    expect(lista.body[3]).toEqual({ id: 'Z-04', nombre: 'Plaza Norte', tipo: 'LIBRE' });
  });

  it('[US-12] CA3 otro rol no puede crear zonas', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await crear(app, 'u1', PLAZA);
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROL_NO_AUTORIZADO');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect((await request(app).get('/api/zonas')).body).toHaveLength(3);
    expect((await crear(app, 'u5', PLAZA)).status).toBe(201);
  });

  it('[US-12] CA4 tipo de zona inválido', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await crear(app, 'u5', { nombre: 'Plaza Norte', tipo: 'OTRA' });
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect((await request(app).get('/api/zonas')).body).toHaveLength(3);
    expect((await crear(app, 'u5', { nombre: 'Plaza Norte', tipo: 'PROHIBIDA' })).status).toBe(201);
  });

  it('[US-12] CA5 entrada inválida', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const respuestas = [
      await crear(app, 'u5', { nombre: '', tipo: 'LIBRE' }),
      await crear(app, null, PLAZA),
      await crear(app, 'u99', PLAZA),
    ];
    // THEN
    for (const res of respuestas) {
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.message.length).toBeGreaterThan(0);
    }
    expect((await request(app).get('/api/zonas')).body).toHaveLength(3);
    expect((await crear(app, 'u5', PLAZA)).status).toBe(201);
  });
});
