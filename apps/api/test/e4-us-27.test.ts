import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { efectoIncidencia, estadoAlDevolver } from '../src/domain/incidencias.js';

type Db = ReturnType<typeof openDb>;

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const reloj = { ahora: new Date('2026-12-01T09:10:00+01:00') }; // martes 1-dic, 09:10 Madrid
  const app = createApp(db, () => reloj.ahora);
  return { db, app, reloj };
}

type App = ReturnType<typeof createApp>;

const reportar = (app: App, usuarioId: string, vehiculoId: string, cuerpo: Record<string, unknown>) =>
  request(app).post(`/api/vehiculos/${vehiculoId}/incidencias`).set('X-Usuario-Id', usuarioId).send(cuerpo);
const reservar = (app: App, usuarioId: string, vehiculoId: string) =>
  request(app).post(`/api/vehiculos/${vehiculoId}/reservar`).set('X-Usuario-Id', usuarioId);
const desbloquear = (app: App, usuarioId: string, vehiculoId: string) =>
  request(app).post(`/api/vehiculos/${vehiculoId}/desbloquear`).set('X-Usuario-Id', usuarioId);
const devolver = (app: App, usuarioId: string, prestamoId: string, estacionId: string) =>
  request(app).post(`/api/prestamos/${prestamoId}/devolver`).set('X-Usuario-Id', usuarioId).send({ estacionId });

const PINCHAZO = { tipo: 'PINCHAZO', descripcion: 'Rueda delantera pinchada' };
const FRENOS = { tipo: 'FRENOS', descripcion: 'Frenos sin respuesta' };

const vehiculo = (db: Db, id: string) =>
  db.prepare(`SELECT estado, estacion_id FROM vehiculo WHERE id = ?`).get(id) as
    | { estado: string; estacion_id: string | null }
    | undefined;
const estadoReserva = (db: Db, id: string) =>
  (db.prepare(`SELECT estado FROM reserva WHERE id = ?`).get(id) as { estado: string } | undefined)?.estado;
const contar = (db: Db, tabla: 'reserva' | 'prestamo') =>
  (db.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get() as { n: number }).n;

// Desbloquea B-006 con u1, reporta una incidencia y devuelve a las 09:22 en ST-05.
async function devolverConIncidencia(cuerpo: Record<string, unknown>) {
  const { db, app, reloj } = montar();
  const desb = await desbloquear(app, 'u1', 'B-006');
  expect(desb.status).toBe(201);
  const inc = await reportar(app, 'u1', 'B-006', cuerpo);
  expect(inc.status).toBe(201);
  reloj.ahora = new Date('2026-12-01T09:22:00+01:00');
  const res = await devolver(app, 'u1', desb.body.id, 'ST-05');
  return { db, res };
}

describe('[US-27] Avería por incidencia grave', () => {
  it('[US-27] CA1 grave sobre vehículo disponible', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-003', PINCHAZO);
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-003');
    expect(res.body.gravedad).toBe('GRAVE');
    expect(res.body.estado).toBe('ABIERTA');
    expect(vehiculo(db, 'B-003')).toEqual({ estado: 'AVERIADO', estacion_id: 'ST-01' });
    expect(vehiculo(db, 'B-004')?.estado).toBe('DISPONIBLE');
  });

  it('[US-27] CA1b efecto de una incidencia en la función pura', () => {
    // GIVEN / WHEN / THEN
    expect(efectoIncidencia('GRAVE', 'DISPONIBLE')).toEqual({ estado: 'AVERIADO', anulaReserva: false });
    expect(efectoIncidencia('GRAVE', 'RESERVADO')).toEqual({ estado: 'AVERIADO', anulaReserva: true });
    expect(efectoIncidencia('GRAVE', 'EN_USO')).toEqual({ estado: 'EN_USO', anulaReserva: false });
    expect(efectoIncidencia('GRAVE', 'AVERIADO')).toEqual({ estado: 'AVERIADO', anulaReserva: false });
    expect(efectoIncidencia('LEVE', 'DISPONIBLE')).toEqual({ estado: 'DISPONIBLE', anulaReserva: false });
    expect(efectoIncidencia('LEVE', 'RESERVADO')).toEqual({ estado: 'RESERVADO', anulaReserva: false });
    expect(efectoIncidencia('LEVE', 'EN_USO')).toEqual({ estado: 'EN_USO', anulaReserva: false });
  });

  it('[US-27] CA2 leve no cambia el estado', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-004', { tipo: 'LUCES', descripcion: 'Luz trasera no enciende' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.gravedad).toBe('LEVE');
    expect(vehiculo(db, 'B-004')?.estado).toBe('DISPONIBLE');
    // THEN (control)
    const control = await reportar(app, 'u1', 'B-003', PINCHAZO);
    expect(control.status).toBe(201);
    expect(vehiculo(db, 'B-003')?.estado).toBe('AVERIADO');
    expect(vehiculo(db, 'B-004')?.estado).toBe('DISPONIBLE');
  });

  it('[US-27] CA3 grave sobre vehículo reservado anula la reserva', async () => {
    // GIVEN
    const { db, app } = montar();
    const r2 = await reservar(app, 'u2', 'B-005');
    expect(r2.status).toBe(201);
    expect(r2.body.estado).toBe('ACTIVA');
    const r3 = await reservar(app, 'u3', 'B-008');
    expect(r3.status).toBe(201);
    expect(r3.body.estado).toBe('ACTIVA');
    // WHEN
    const res = await reportar(app, 'u1', 'B-005', FRENOS);
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-005');
    expect(res.body.gravedad).toBe('GRAVE');
    expect(vehiculo(db, 'B-005')).toEqual({ estado: 'AVERIADO', estacion_id: 'ST-01' });
    expect(estadoReserva(db, r2.body.id)).toBe('CADUCADA');
    expect(estadoReserva(db, r3.body.id)).toBe('ACTIVA');
    expect(vehiculo(db, 'B-008')?.estado).toBe('RESERVADO');
  });

  it('[US-27] CA4 leve sobre vehículo reservado no anula la reserva', async () => {
    // GIVEN
    const { db, app } = montar();
    const r2 = await reservar(app, 'u2', 'B-005');
    expect(r2.status).toBe(201);
    expect(r2.body.estado).toBe('ACTIVA');
    // WHEN
    const res = await reportar(app, 'u1', 'B-005', { tipo: 'LUCES', descripcion: 'Luz trasera floja' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.gravedad).toBe('LEVE');
    expect(vehiculo(db, 'B-005')?.estado).toBe('RESERVADO');
    expect(estadoReserva(db, r2.body.id)).toBe('ACTIVA');
    // THEN (control)
    const control = await reportar(app, 'u1', 'B-005', FRENOS);
    expect(control.status).toBe(201);
    expect(vehiculo(db, 'B-005')?.estado).toBe('AVERIADO');
    expect(estadoReserva(db, r2.body.id)).toBe('CADUCADA');
  });

  it('[US-27] CA5 grave sobre vehículo en uso, el préstamo sigue', async () => {
    // GIVEN
    const { db, app } = montar();
    const desb = await desbloquear(app, 'u1', 'B-006');
    expect(desb.status).toBe(201);
    expect(desb.body.estado).toBe('EN_CURSO');
    // WHEN
    const res = await reportar(app, 'u1', 'B-006', FRENOS);
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-006');
    expect(res.body.gravedad).toBe('GRAVE');
    const p = db.prepare(`SELECT estado, fin FROM prestamo WHERE id = ?`).get(desb.body.id) as
      | { estado: string; fin: string | null }
      | undefined;
    expect(p?.estado).toBe('EN_CURSO');
    expect(p?.fin).toBeNull();
    expect(vehiculo(db, 'B-006')).toEqual({ estado: 'EN_USO', estacion_id: null });
    // THEN (control)
    const control = await reportar(app, 'u2', 'B-003', PINCHAZO);
    expect(control.status).toBe(201);
    expect(vehiculo(db, 'B-003')?.estado).toBe('AVERIADO');
  });

  it('[US-27] CA6 al devolver un vehículo con avería grave queda averiado', async () => {
    // GIVEN / WHEN
    const { db, res } = await devolverConIncidencia(FRENOS);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.vehiculoId).toBe('B-006');
    expect(res.body.estado).toBe('FINALIZADO');
    expect(res.body.minutos).toBe(12);
    expect(res.body.estacionDestinoId).toBe('ST-05');
    expect(vehiculo(db, 'B-006')).toEqual({ estado: 'AVERIADO', estacion_id: 'ST-05' });
  });

  it('[US-27] CA6b estado al devolver en la función pura', () => {
    // GIVEN / WHEN / THEN
    expect(estadoAlDevolver([])).toBe('DISPONIBLE');
    expect(estadoAlDevolver([{ gravedad: 'GRAVE', estado: 'ABIERTA' }])).toBe('AVERIADO');
    expect(estadoAlDevolver([{ gravedad: 'GRAVE', estado: 'EN_REPARACION' }])).toBe('AVERIADO');
    expect(estadoAlDevolver([{ gravedad: 'GRAVE', estado: 'RESUELTA' }])).toBe('DISPONIBLE');
    expect(estadoAlDevolver([{ gravedad: 'LEVE', estado: 'ABIERTA' }])).toBe('DISPONIBLE');
    expect(
      estadoAlDevolver([
        { gravedad: 'LEVE', estado: 'ABIERTA' },
        { gravedad: 'GRAVE', estado: 'ABIERTA' },
      ]),
    ).toBe('AVERIADO');
  });

  it('[US-27] CA7 al devolver con avería leve queda disponible', async () => {
    // GIVEN / WHEN
    const { db, res } = await devolverConIncidencia({ tipo: 'LUCES', descripcion: 'Luz trasera floja' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('FINALIZADO');
    expect(vehiculo(db, 'B-006')).toEqual({ estado: 'DISPONIBLE', estacion_id: 'ST-05' });
    // THEN (control: BD nueva con FRENOS)
    const control = await devolverConIncidencia(FRENOS);
    expect(control.res.status).toBe(200);
    expect(vehiculo(control.db, 'B-006')?.estado).toBe('AVERIADO');
  });

  it('[US-27] CA8 un vehículo averiado no se reserva', async () => {
    // GIVEN
    const { db, app } = montar();
    const inc = await reportar(app, 'u1', 'B-003', PINCHAZO);
    expect(inc.status).toBe(201);
    // WHEN
    const res = await reservar(app, 'u2', 'B-003');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('VEHICULO_NO_DISPONIBLE');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(contar(db, 'reserva')).toBe(0);
  });

  it('[US-27] CA9 un vehículo averiado no se desbloquea', async () => {
    // GIVEN
    const { db, app } = montar();
    const inc = await reportar(app, 'u1', 'B-003', PINCHAZO);
    expect(inc.status).toBe(201);
    // WHEN
    const res = await desbloquear(app, 'u2', 'B-003');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('VEHICULO_NO_DISPONIBLE');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(contar(db, 'prestamo')).toBe(0);
  });
});
