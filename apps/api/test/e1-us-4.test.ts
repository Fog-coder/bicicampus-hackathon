import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

describe('[US-4] Batería baja en vehículos', () => {
  let app: ReturnType<typeof createApp>;
  const get = (q: string) => request(app).get(`/api/vehiculos${q}`);

  beforeAll(() => {
    const db = openDb(':memory:');
    seed(db);
    app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
  });

  it('[US-4] CA1 patinete con batería baja', async () => {
    // GIVEN datos semilla (P-018 bateria 19 en ST-07); WHEN
    const res = await get('?tipo=PATINETE&estacionId=ST-07');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body).toMatchObject([{ id: 'P-018', reservable: false, marca: 'batería baja' }]);
  });

  it('[US-4] CA2 batería en el límite', async () => {
    // GIVEN datos semilla (P-017 bateria 20 en ST-06); WHEN
    const res = await get('?tipo=PATINETE&estacionId=ST-06');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body).toMatchObject([{ id: 'P-015' }, { id: 'P-016' }, { id: 'P-017', reservable: true, marca: null }]);
  });

  it('[US-4] CA3 el patinete con batería baja se muestra aunque no sea reservable', async () => {
    // GIVEN datos semilla (P-020 bateria 5); WHEN
    const res = await get('?tipo=PATINETE');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(20);
    const p20 = res.body.filter((v: { id: string }) => v.id === 'P-020');
    expect(p20).toHaveLength(1);
    expect(p20).toMatchObject([{ id: 'P-020', reservable: false, marca: 'batería baja' }]);
  });
});
