import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';

type V = { id: string; estado: string; estacionId: string | null; zonaId: string | null; bateria: number | null; reservable: boolean; marca: string | null };

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
  db.prepare(
    `UPDATE vehiculo SET estado='FUERA_DE_ESTACION', estacion_id=NULL, zona_id='Z-01' WHERE id='P-017'`,
  ).run();
  return app;
}

describe('[US-15] Catálogo con vehículos fuera de estación', () => {
  it('[US-15] CA1 el catálogo muestra el patinete fuera de estación con su zona', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await request(app).get('/api/vehiculos?tipo=PATINETE');
    // THEN
    const lista = res.body as V[];
    expect(res.status).toBe(200);
    expect(lista).toHaveLength(20);
    expect(lista.map((v) => v.id)).toEqual(Array.from({ length: 20 }, (_, i) => `P-${String(i + 1).padStart(3, '0')}`));
    expect(lista.find((v) => v.id === 'P-017')).toMatchObject({ estado: 'FUERA_DE_ESTACION', zonaId: 'Z-01', estacionId: null });
    expect(lista.find((v) => v.id === 'P-018')).toMatchObject({ estado: 'DISPONIBLE', estacionId: 'ST-07', zonaId: null });
  });

  it('[US-15] CA2 filtro por estado', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await request(app).get('/api/vehiculos?estado=FUERA_DE_ESTACION');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ id: 'P-017', estado: 'FUERA_DE_ESTACION', zonaId: 'Z-01' });
  });

  it('[US-15] CA3 solo disponibles excluye los fuera de estación', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await request(app).get('/api/vehiculos?tipo=PATINETE&soloDisponibles=true');
    // THEN
    const lista = res.body as V[];
    expect(res.status).toBe(200);
    expect(lista.some((v) => v.id === 'P-017')).toBe(false);
    expect(lista.every((v) => v.estado === 'DISPONIBLE')).toBe(true);
    const control = await request(app).get('/api/vehiculos?tipo=PATINETE');
    expect(control.body).toHaveLength(20);
    expect((control.body as V[]).some((v) => v.id === 'P-017')).toBe(true);
  });

  it('[US-15] CA4 estado inválido', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await request(app).get('/api/vehiculos?estado=OTRO');
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
  });

  it('[US-15] CA5 el patinete fuera de estación no es reservable aunque su batería lo permita', async () => {
    // GIVEN
    const app = montar();
    // WHEN
    const res = await request(app).get('/api/vehiculos?tipo=PATINETE');
    // THEN
    const lista = res.body as V[];
    expect(res.status).toBe(200);
    expect(lista).toHaveLength(20);
    expect(lista.find((v) => v.id === 'P-017')).toMatchObject({ estado: 'FUERA_DE_ESTACION', bateria: 20, reservable: false, marca: null });
    expect(lista.find((v) => v.id === 'P-015')).toMatchObject({ estado: 'DISPONIBLE', bateria: 44, reservable: true, marca: null });
    expect(lista.find((v) => v.id === 'P-018')).toMatchObject({ bateria: 19, reservable: false, marca: 'batería baja' });
  });
});
