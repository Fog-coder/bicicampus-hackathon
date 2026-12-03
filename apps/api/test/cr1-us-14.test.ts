import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { calcularDisponibilidad } from '../src/domain/estaciones.js';

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
  return { db, app };
}

const cuenta = (db: ReturnType<typeof openDb>, tabla: 'reserva' | 'prestamo') =>
  (db.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get() as { n: number }).n;
const estadoDe = (db: ReturnType<typeof openDb>, id: string) =>
  (db.prepare(`SELECT estado FROM vehiculo WHERE id = ?`).get(id) as { estado: string }).estado;

describe('[US-14] Excluir del cómputo un patinete fuera de estación', () => {
  it('[US-14] CA1 un patinete fuera de estación no ocupa dock', () => {
    // GIVEN
    const vehiculos = [
      { tipo: 'BICI' as const, estado: 'DISPONIBLE' as const },
      { tipo: 'BICI' as const, estado: 'DISPONIBLE' as const },
      { tipo: 'BICI' as const, estado: 'DISPONIBLE' as const },
      { tipo: 'PATINETE' as const, estado: 'FUERA_DE_ESTACION' as const },
    ];
    // WHEN
    const r = calcularDisponibilidad(10, vehiculos);
    // THEN
    expect(r.docksLibres).toBe(7);
    expect(r.bicisDisponibles).toBe(3);
    expect(r.patinetesDisponibles).toBe(0);
  });

  it('[US-14] CA2 un patinete fuera de estación no cuenta como disponible', async () => {
    // GIVEN
    const { db, app } = montar();
    db.prepare(`UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', zona_id = 'Z-01' WHERE id = 'P-017'`).run();
    // WHEN
    const res = await request(app).get('/api/estaciones');
    // THEN
    const lista = res.body as Array<{ id: string; patinetesDisponibles: number; docksLibres: number }>;
    const st06 = lista.find((e) => e.id === 'ST-06')!;
    expect(res.status).toBe(200);
    expect(st06.patinetesDisponibles).toBe(2);
    expect(st06.docksLibres).toBe(4);
    expect(lista.reduce((s, e) => s + e.patinetesDisponibles, 0)).toBe(19);
  });

  it('[US-14] CA3 un patinete fuera de estación no se puede reservar', async () => {
    // GIVEN
    const { db, app } = montar();
    db.prepare(
      `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01' WHERE id = 'P-017'`,
    ).run();
    // WHEN
    const res = await request(app).post('/api/vehiculos/P-017/reservar').set('X-Usuario-Id', 'u1');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('VEHICULO_NO_DISPONIBLE');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(cuenta(db, 'reserva')).toBe(0);
    expect(estadoDe(db, 'P-017')).toBe('FUERA_DE_ESTACION');
  });

  it('[US-14] CA4 un patinete fuera de estación no se puede desbloquear', async () => {
    // GIVEN
    const { db, app } = montar();
    db.prepare(
      `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01' WHERE id = 'P-017'`,
    ).run();
    // WHEN
    const res = await request(app).post('/api/vehiculos/P-017/desbloquear').set('X-Usuario-Id', 'u1');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('VEHICULO_NO_DISPONIBLE');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(cuenta(db, 'prestamo')).toBe(0);
    expect(estadoDe(db, 'P-017')).toBe('FUERA_DE_ESTACION');
  });
});
