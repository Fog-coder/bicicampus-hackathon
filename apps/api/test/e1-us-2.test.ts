import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

describe('[US-2] Ficha de estación', () => {
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    const db = openDb(':memory:');
    seed(db);
    app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
  });

  it('[US-2] CA1 ficha de estación activa', async () => {
    // GIVEN datos semilla; WHEN
    const res = await request(app).get('/api/estaciones/ST-08');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('ST-08');
    expect(res.body.bicisDisponibles).toBe(4);
    expect(res.body.patinetesDisponibles).toBe(2);
    expect(res.body.docksLibres).toBe(9);
  });

  it('[US-2] CA2 vehículos de la ficha ordenados por id', async () => {
    // GIVEN datos semilla; WHEN
    const res = await request(app).get('/api/estaciones/ST-08');
    // THEN
    expect(res.body.vehiculos.map((x: { id: string }) => x.id)).toEqual([
      'B-056', 'B-057', 'B-058', 'B-059', 'B-060', 'P-019', 'P-020',
    ]);
  });

  it('[US-2] CA3 estación inactiva', async () => {
    // GIVEN datos semilla (ST-09 inactiva); WHEN
    const res = await request(app).get('/api/estaciones/ST-09');
    const activa = await request(app).get('/api/estaciones/ST-08');
    // THEN
    expect(res.status).toBe(404);
    expect(activa.status).toBe(200);
  });
});
