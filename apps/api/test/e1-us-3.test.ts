import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

const rango = (p: 'B' | 'P', desde: number, hasta: number) =>
  Array.from({ length: hasta - desde + 1 }, (_, i) => `${p}-${String(desde + i).padStart(3, '0')}`);
const ids = (xs: string[]) => xs.map((id) => ({ id }));
// forma de la spec: id, tipo, estacionId, estado, bateria (null en bicis); sin exigir campos extra
const forma = (xs: string[]) =>
  xs.map((id) => ({
    id,
    tipo: id.startsWith('B') ? 'BICI' : 'PATINETE',
    estacionId: expect.any(String),
    estado: expect.any(String),
    bateria: id.startsWith('B') ? null : expect.any(Number),
  }));

describe('[US-3] Buscar vehículos', () => {
  let app: ReturnType<typeof createApp>;
  const get = (q = '') => request(app).get(`/api/vehiculos${q}`);

  beforeAll(() => {
    const db = openDb(':memory:');
    seed(db);
    app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
  });

  it('[US-3] CA1 filtro por tipo', async () => {
    // GIVEN datos semilla; WHEN
    const res = await get('?tipo=PATINETE');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(20);
    expect(res.body).toMatchObject(forma(rango('P', 1, 20)));
  });

  it('[US-3] CA2 filtro por batería mínima', async () => {
    // GIVEN datos semilla; WHEN
    const res = await get('?tipo=PATINETE&bateriaMin=20');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(17);
    expect(res.body).toMatchObject(ids(rango('P', 1, 17)));
    const got = res.body.map((v: { id: string }) => v.id);
    expect(got).not.toContain('P-018');
    expect(got).not.toContain('P-019');
    expect(got).not.toContain('P-020');
  });

  it('[US-3] CA3 bateriaMin solo devuelve patinetes', async () => {
    // GIVEN datos semilla; WHEN
    const res = await get('?tipo=BICI&bateriaMin=50');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('[US-3] CA4 bateriaMin sin tipo', async () => {
    // GIVEN datos semilla; WHEN
    const res = await get('?bateriaMin=50');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(13);
    expect(res.body).toMatchObject(ids(rango('P', 1, 13)));
    expect(res.body.filter((v: { tipo: string }) => v.tipo === 'BICI')).toHaveLength(0);
  });

  it('[US-3] CA5 filtro por estación', async () => {
    // GIVEN datos semilla; WHEN
    const res = await get('?estacionId=ST-08');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(7);
    expect(res.body).toMatchObject(ids([...rango('B', 56, 60), 'P-019', 'P-020']));
  });

  it('[US-3] CA6 solo disponibles', async () => {
    // GIVEN datos semilla (B-060 AVERIADO); WHEN
    const res = await get('?estacionId=ST-08&soloDisponibles=true');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(6);
    expect(res.body).toMatchObject(ids([...rango('B', 56, 59), 'P-019', 'P-020']));
    expect(res.body.map((v: { id: string }) => v.id)).not.toContain('B-060');
  });

  it('[US-3] CA7 filtros combinados con Y', async () => {
    // GIVEN datos semilla; WHEN
    const res = await get('?tipo=PATINETE&estacionId=ST-07&bateriaMin=19');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body).toMatchObject([{ id: 'P-018' }]);
  });

  it('[US-3] CA8 vehículos de una estación inactiva', async () => {
    // GIVEN semilla en BD propia (ST-09 inactiva) más B-901 en ST-09
    const db = openDb(':memory:');
    seed(db);
    db.prepare(
      "INSERT INTO vehiculo (id, tipo, estacion_id, estado, bateria) VALUES ('B-901', 'BICI', 'ST-09', 'DISPONIBLE', NULL)",
    ).run();
    const app8 = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
    // WHEN
    const inactiva = await request(app8).get('/api/vehiculos?estacionId=ST-09');
    const todos = await request(app8).get('/api/vehiculos');
    const control = await request(app8).get('/api/vehiculos?estacionId=ST-08');
    // THEN
    expect(inactiva.status).toBe(200);
    expect(inactiva.body).toEqual([]);
    expect(todos.body).toHaveLength(80);
    expect(todos.body.map((v: { id: string }) => v.id)).not.toContain('B-901');
    expect(control.body).toHaveLength(7);
  });

  it('[US-3] CA9 orden por id', async () => {
    // GIVEN datos semilla; WHEN
    const res = await get();
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(80);
    expect(res.body).toMatchObject(forma([...rango('B', 1, 60), ...rango('P', 1, 20)]));
  });
});
