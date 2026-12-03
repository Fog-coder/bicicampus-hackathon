import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { recargoDevolucionLibre } from '../src/domain/tarifas.js';

type Db = ReturnType<typeof openDb>;

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:50:00+01:00'));
  return { db, app };
}

const devolverId = (app: ReturnType<typeof createApp>, id: string, usuario: string, body: Record<string, unknown>) =>
  request(app).post(`/api/prestamos/${id}/devolver`).set('X-Usuario-Id', usuario).send(body);

// Filas extra del design.md
function PRE(db: Db, usuario: string, vehiculo: string, origen: string, inicio: string, n = 1) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, zona_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, NULL, NULL, 'EN_CURSO', 0, NULL, NULL, NULL)`,
  ).run(`PRE-T${n}`, `BC-T00${n}`, vehiculo, usuario, origen, inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculo);
}

function PRE_T0(db: Db) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, zona_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES ('PRE-T0', 'BC-T010', 'B-003', 'u1', 'ST-01', NULL, 'Z-01', '2026-12-01T06:20:00.000Z', '2026-12-01T06:30:00.000Z', 10, 'FINALIZADO', 0, 500, 100, NULL)`,
  ).run();
}

const fila = (db: Db, id = 'PRE-T1') =>
  db.prepare(`SELECT estado, importe_cent, recargo_cent FROM prestamo WHERE id = ?`).get(id) as {
    estado: string;
    importe_cent: number | null;
    recargo_cent: number | null;
  };

const INICIO = '2026-12-01T08:40:00.000Z';

describe('[US-16] Recargo de la devolución libre', () => {
  it('[US-16] CA1 recargo sin bono', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-017', 'ST-06', INICIO);
    // WHEN
    const res = await devolverId(app, 'PRE-T1', 'u1', { zonaId: 'Z-01' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.importeCent).toBe(200);
    expect(res.body.recargoCent).toBe(100);
    expect(res.body.bonoAplicado).toBeNull();
    const f = fila(db);
    expect(f.importe_cent).toBe(200);
    expect(f.recargo_cent).toBe(100);
  });

  it('[US-16] CA1b la función pura del recargo', () => {
    // GIVEN / WHEN
    const libre = recargoDevolucionLibre(true);
    const estacion = recargoDevolucionLibre(false);
    // THEN
    expect(libre).toBe(100);
    expect(estacion).toBe(0);
  });

  it('[US-16] CA2 el recargo no se descuenta con el bono', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u2', 'P-001', 'ST-01', INICIO);
    // WHEN
    const res = await devolverId(app, 'PRE-T1', 'u2', { zonaId: 'Z-03' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.recargoCent).toBe(100);
    expect(res.body.bonoAplicado).toBe('PLUS');
    const f = fila(db);
    expect(f.importe_cent).toBe(100);
    expect(f.recargo_cent).toBe(100);
  });

  it('[US-16] CA3 el recargo no cuenta para el tope diario', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE_T0(db);
    PRE(db, 'u1', 'P-001', 'ST-01', INICIO);
    // WHEN
    const res = await devolverId(app, 'PRE-T1', 'u1', { zonaId: 'Z-01' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.recargoCent).toBe(100);
    const f = fila(db);
    expect(f.importe_cent).toBe(100);
    expect(f.recargo_cent).toBe(100);
  });

  it('[US-16] CA4 la devolución en estación no lleva recargo', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-017', 'ST-06', INICIO, 1);
    PRE(db, 'u5', 'P-001', 'ST-01', INICIO, 2);
    // WHEN
    const res = await devolverId(app, 'PRE-T1', 'u1', { estacionId: 'ST-05' });
    const control = await devolverId(app, 'PRE-T2', 'u5', { zonaId: 'Z-01' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.importeCent).toBe(200);
    expect(res.body.recargoCent).toBe(0);
    expect(fila(db).recargo_cent).toBe(0);
    expect(control.status).toBe(200);
    expect(control.body.importeCent).toBe(200);
    expect(control.body.recargoCent).toBe(100);
  });

  it('[US-16] CA5 una devolución rechazada no cobra recargo', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-017', 'ST-06', INICIO);
    // WHEN
    const rechazada = await devolverId(app, 'PRE-T1', 'u1', { zonaId: 'Z-02' });
    const trasRechazo = fila(db);
    const ok = await devolverId(app, 'PRE-T1', 'u1', { zonaId: 'Z-01' });
    // THEN
    expect(rechazada.status).toBe(409);
    expect(rechazada.body.code).toBe('ZONA_PROHIBIDA');
    expect(typeof rechazada.body.message).toBe('string');
    expect(rechazada.body.message.length).toBeGreaterThan(0);
    expect(trasRechazo.estado).toBe('EN_CURSO');
    expect(trasRechazo.recargo_cent).toBeNull();
    expect(trasRechazo.importe_cent).toBeNull();
    expect(ok.status).toBe(200);
    expect(ok.body.recargoCent).toBe(100);
  });
});
