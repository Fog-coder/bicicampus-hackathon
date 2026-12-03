import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { calcularBloqueo } from '../src/domain/usuarios.js';

type Db = ReturnType<typeof openDb>;

function montar(reloj: string) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(reloj));
  return { db, app };
}

// Filas PRE-X1 / PRE-X2 (FINALIZADO, excedido) del design.md
function PRE_X(db: Db, id: 'PRE-X1' | 'PRE-X2', usuarioId: string, vehiculoId: string, inicio: string, fin: string) {
  const codigo = id === 'PRE-X1' ? 'BC-X001' : 'BC-X002';
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES (?, ?, ?, ?, 'ST-01', 'ST-02', ?, ?, 360, 'FINALIZADO', 1)`,
  ).run(id, codigo, vehiculoId, usuarioId, inicio, fin);
}

const d = (iso: string) => new Date(iso);

describe('[US-23] Bloqueo de usuario por excesos', () => {
  it('[US-23] CA1 dos excesos en 30 días bloquean 7 días', () => {
    // GIVEN
    const excesos = [d('2026-11-02T09:00:00.000Z'), d('2026-11-20T09:00:00.000Z')];
    const now = d('2026-11-25T09:00:00.000Z');
    // WHEN
    const directo = calcularBloqueo(excesos, now);
    const inverso = calcularBloqueo([...excesos].reverse(), now);
    // THEN
    expect(directo.bloqueado).toBe(true);
    expect(directo.hasta?.toISOString()).toBe('2026-11-27T09:00:00.000Z');
    expect(inverso.bloqueado).toBe(true);
    expect(inverso.hasta?.toISOString()).toBe('2026-11-27T09:00:00.000Z');
  });

  it('[US-23] CA1b límites del intervalo de bloqueo', () => {
    // GIVEN
    const excesos = [d('2026-11-02T09:00:00.000Z'), d('2026-11-20T09:00:00.000Z')];
    // WHEN
    const inicio = calcularBloqueo(excesos, d('2026-11-20T09:00:00.000Z'));
    const antesDelFin = calcularBloqueo(excesos, d('2026-11-27T08:59:59.999Z'));
    const enElFin = calcularBloqueo(excesos, d('2026-11-27T09:00:00.000Z'));
    // THEN
    expect(inicio.bloqueado).toBe(true);
    expect(inicio.hasta?.toISOString()).toBe('2026-11-27T09:00:00.000Z');
    expect(antesDelFin.bloqueado).toBe(true);
    expect(antesDelFin.hasta?.toISOString()).toBe('2026-11-27T09:00:00.000Z');
    expect(enElFin.bloqueado).toBe(false);
    expect(enElFin.hasta).toBeNull();
  });

  it('[US-23] CA3 un solo exceso no bloquea', async () => {
    // GIVEN
    const now = d('2026-12-01T08:10:00.000Z');
    const { db, app } = montar('2026-12-01T08:10:00.000Z');
    PRE_X(db, 'PRE-X1', 'u1', 'B-020', '2026-11-25T03:00:00.000Z', '2026-11-25T09:00:00.000Z');
    // WHEN
    const uno = calcularBloqueo([d('2026-11-25T09:00:00.000Z')], now);
    const contraste = calcularBloqueo([d('2026-11-25T09:00:00.000Z'), d('2026-11-30T09:00:00.000Z')], now);
    const res = await request(app).post('/api/vehiculos/B-001/desbloquear').set('X-Usuario-Id', 'u1');
    // THEN
    expect(uno.bloqueado).toBe(false);
    expect(uno.hasta).toBeNull();
    expect(contraste.bloqueado).toBe(true);
    expect(contraste.hasta?.toISOString()).toBe('2026-12-07T09:00:00.000Z');
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-001');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.estado).toBe('EN_CURSO');
  });

  it('[US-23] CA4 dos excesos separados más de 30 días no bloquean', () => {
    // GIVEN
    const now = d('2026-12-01T10:00:00.000Z');
    // WHEN
    const lejanos = calcularBloqueo([d('2026-10-01T08:00:00.000Z'), d('2026-12-01T09:00:00.000Z')], now);
    const contraste = calcularBloqueo([d('2026-11-20T09:00:00.000Z'), d('2026-12-01T09:00:00.000Z')], now);
    // THEN
    expect(lejanos.bloqueado).toBe(false);
    expect(lejanos.hasta).toBeNull();
    expect(contraste.bloqueado).toBe(true);
    expect(contraste.hasta?.toISOString()).toBe('2026-12-08T09:00:00.000Z');
  });

  it('[US-23] CA2 el bloqueo impide desbloquear (regresión: no falla sin código)', async () => {
    // GIVEN
    const { db, app } = montar('2026-11-25T09:00:00.000Z');
    PRE_X(db, 'PRE-X1', 'u3', 'B-020', '2026-11-02T03:00:00.000Z', '2026-11-02T09:00:00.000Z');
    PRE_X(db, 'PRE-X2', 'u3', 'B-021', '2026-11-20T03:00:00.000Z', '2026-11-20T09:00:00.000Z');
    // WHEN
    const res = await request(app).post('/api/vehiculos/B-003/desbloquear').set('X-Usuario-Id', 'u3');
    const filas = (db.prepare(`SELECT COUNT(*) AS n FROM prestamo`).get() as { n: number }).n;
    const estadoB003 = (db.prepare(`SELECT estado FROM vehiculo WHERE id = 'B-003'`).get() as { estado: string }).estado;
    const control = await request(app).post('/api/vehiculos/B-003/desbloquear').set('X-Usuario-Id', 'u2');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('USUARIO_BLOQUEADO');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(filas).toBe(2);
    expect(estadoB003).toBe('DISPONIBLE');
    expect(control.status).toBe(201);
    expect(control.body.vehiculoId).toBe('B-003');
    expect(control.body.usuarioId).toBe('u2');
  });
});
