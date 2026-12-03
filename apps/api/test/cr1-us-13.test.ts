import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { contarDevolucionesLibres, validarDevolucionLibre } from '../src/domain/prestamos.js';

type Db = ReturnType<typeof openDb>;

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:50:00+01:00'));
  return { db, app };
}

const devolverId = (app: ReturnType<typeof createApp>, id: string, usuario: string, body: Record<string, unknown>) =>
  request(app).post(`/api/prestamos/${id}/devolver`).set('X-Usuario-Id', usuario).send(body);
const devolver = (app: ReturnType<typeof createApp>, usuario: string, body: Record<string, unknown>) =>
  devolverId(app, 'PRE-T1', usuario, body);

// Filas extra del design.md
function PRE(db: Db, usuario: string, vehiculo: string, origen: string, inicio: string, n = 1) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, zona_destino_id, inicio, fin, minutos, estado, excedido) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, NULL, NULL, 'EN_CURSO', 0)`,
  ).run(`PRE-T${n}`, `BC-T00${n}`, vehiculo, usuario, origen, inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculo);
}

function insertarLibres(db: Db, usuario: string, n: number, fines: string[]) {
  const ins = db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, zona_destino_id, inicio, fin, minutos, estado, excedido) VALUES (?, ?, 'P-002', ?, 'ST-01', NULL, 'Z-01', ?, ?, 10, 'FINALIZADO', 0)`,
  );
  for (let i = 1; i <= n; i++) {
    const fin = fines[i - 1] ?? fines[0];
    ins.run(`LIB-T${i}`, `BC-L00${i}`, usuario, new Date(new Date(fin).getTime() - 10 * 60000).toISOString(), fin);
  }
}
const LIBRES = (db: Db, u: string, n: number) =>
  insertarLibres(db, u, n, ['2026-11-28T10:00:00.000Z', '2026-11-29T10:00:00.000Z', '2026-11-30T10:00:00.000Z']);
const LIBRES_ANTIGUAS = (db: Db, u: string, n: number) =>
  insertarLibres(db, u, n, ['2026-11-23T10:00:00.000Z']);

const prestamo = (db: Db, id = 'PRE-T1') =>
  db.prepare(`SELECT * FROM prestamo WHERE id = ?`).get(id) as Record<string, unknown>;
const vehiculo = (db: Db, id: string) =>
  db.prepare(`SELECT * FROM vehiculo WHERE id = ?`).get(id) as Record<string, unknown>;

function esperarError(res: request.Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(res.body.code).toBe(code);
  expect(typeof res.body.message).toBe('string');
  expect(res.body.message.length).toBeGreaterThan(0);
}

describe('[US-13] Devolver un patinete en zona libre', () => {
  it('[US-13] CA1 devolución libre correcta', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-017', 'ST-06', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u1', { zonaId: 'Z-01' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('PRE-T1');
    expect(res.body.codigo).toBe('BC-T001');
    expect(res.body.vehiculoId).toBe('P-017');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.estacionOrigenId).toBe('ST-06');
    expect(res.body.estacionDestinoId).toBeNull();
    expect(res.body.inicio).toBe('2026-12-01T08:40:00.000Z');
    expect(res.body.fin).toBe('2026-12-01T08:50:00.000Z');
    expect(res.body.minutos).toBe(10);
    expect(res.body.estado).toBe('FINALIZADO');
    expect(res.body.excedido).toBe(false);
    const p = prestamo(db);
    expect(p.estado).toBe('FINALIZADO');
    expect(p.minutos).toBe(10);
    expect(p.estacion_destino_id).toBeNull();
    expect(p.zona_destino_id).toBe('Z-01');
    const v = vehiculo(db, 'P-017');
    expect(v.estado).toBe('FUERA_DE_ESTACION');
    expect(v.estacion_id).toBeNull();
    expect(v.zona_id).toBe('Z-01');
    expect(v.bateria).toBe(17);
  });

  it('[US-13] CA2 una bici no puede devolverse en zona', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'B-001', 'ST-01', '2026-12-01T08:10:00.000Z');
    // WHEN
    const res = await devolver(app, 'u1', { zonaId: 'Z-01' });
    // THEN
    esperarError(res, 409, 'DEVOLUCION_LIBRE_NO_PERMITIDA');
    const p = prestamo(db);
    expect(p.estado).toBe('EN_CURSO');
    expect(p.fin).toBeNull();
    const v = vehiculo(db, 'B-001');
    expect(v.estado).toBe('EN_USO');
    expect(v.zona_id).toBeNull();
    const control = await devolver(app, 'u1', { estacionId: 'ST-05' });
    expect(control.status).toBe(200);
  });

  it('[US-13] CA3 zona prohibida', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-017', 'ST-06', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u1', { zonaId: 'Z-02' });
    // THEN
    esperarError(res, 409, 'ZONA_PROHIBIDA');
    const p = prestamo(db);
    expect(p.estado).toBe('EN_CURSO');
    expect(p.fin).toBeNull();
    const v = vehiculo(db, 'P-017');
    expect(v.estado).toBe('EN_USO');
    expect(v.zona_id).toBeNull();
    const control = await devolver(app, 'u1', { zonaId: 'Z-01' });
    expect(control.status).toBe(200);
  });

  it('[US-13] CA4 tercera devolución libre en 7 días permitida', async () => {
    // GIVEN
    const { db, app } = montar();
    LIBRES(db, 'u2', 2);
    PRE(db, 'u2', 'P-001', 'ST-01', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u2', { zonaId: 'Z-03' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('FINALIZADO');
    expect(res.body.minutos).toBe(10);
    const v = vehiculo(db, 'P-001');
    expect(v.estado).toBe('FUERA_DE_ESTACION');
    expect(v.zona_id).toBe('Z-03');
  });

  it('[US-13] CA5 cuarta devolución libre en 7 días bloqueada', async () => {
    // GIVEN
    const { db, app } = montar();
    LIBRES(db, 'u2', 3);
    PRE(db, 'u2', 'P-001', 'ST-01', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u2', { zonaId: 'Z-03' });
    // THEN
    esperarError(res, 409, 'DEVOLUCION_LIBRE_BLOQUEADA');
    const p = prestamo(db);
    expect(p.estado).toBe('EN_CURSO');
    expect(p.fin).toBeNull();
    const v = vehiculo(db, 'P-001');
    expect(v.estado).toBe('EN_USO');
    expect(v.zona_id).toBeNull();
    const control = await devolver(app, 'u2', { estacionId: 'ST-05' });
    expect(control.status).toBe(200);
  });

  it('[US-13] CA6 las devoluciones libres de hace más de 7 días no cuentan', async () => {
    // GIVEN
    const { db, app } = montar();
    LIBRES_ANTIGUAS(db, 'u2', 3);
    PRE(db, 'u2', 'P-001', 'ST-01', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u2', { zonaId: 'Z-03' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('FINALIZADO');
    const v = vehiculo(db, 'P-001');
    expect(v.estado).toBe('FUERA_DE_ESTACION');
    expect(v.zona_id).toBe('Z-03');
  });

  it('[US-13] CA6b ventana móvil y umbral en las funciones puras', () => {
    // GIVEN
    const now = new Date('2026-12-01T08:50:00.000Z');
    const fines = [
      '2026-11-30T10:00:00.000Z',
      '2026-11-24T09:00:00.000Z',
      '2026-11-24T08:00:00.000Z',
      '2026-11-23T10:00:00.000Z',
    ].map((f) => new Date(f));
    const base = {
      usuarioId: 'u2',
      titularId: 'u2',
      tipo: 'PATINETE' as const,
      zona: { tipo: 'LIBRE' as const },
    };
    // WHEN
    const cuenta = contarDevolucionesLibres(fines, now);
    const con2 = validarDevolucionLibre({ ...base, devolucionesLibresEnVentana: 2 });
    const con3 = validarDevolucionLibre({ ...base, devolucionesLibresEnVentana: 3 });
    // THEN
    expect(cuenta).toBe(2);
    expect(con2).toBeNull();
    expect(con3).toBe('DEVOLUCION_LIBRE_BLOQUEADA');
  });

  it('[US-13] CA7 solo el titular devuelve, también en zona', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-001', 'ST-01', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u2', { zonaId: 'Z-02' });
    // THEN
    esperarError(res, 409, 'NO_ES_TITULAR');
    expect(res.body.code).not.toBe('ZONA_PROHIBIDA');
    expect(prestamo(db).estado).toBe('EN_CURSO');
    const control = await devolver(app, 'u1', { zonaId: 'Z-01' });
    expect(control.status).toBe(200);
  });

  it('[US-13] CA8 DEVOLUCION_LIBRE_NO_PERMITIDA antes que ZONA_PROHIBIDA y DEVOLUCION_LIBRE_BLOQUEADA', async () => {
    // GIVEN
    const { db, app } = montar();
    LIBRES(db, 'u2', 3);
    PRE(db, 'u2', 'B-001', 'ST-01', '2026-12-01T08:10:00.000Z');
    // WHEN
    const res = await devolver(app, 'u2', { zonaId: 'Z-02' });
    // THEN
    esperarError(res, 409, 'DEVOLUCION_LIBRE_NO_PERMITIDA');
    expect(res.body.code).not.toBe('ZONA_PROHIBIDA');
    expect(res.body.code).not.toBe('DEVOLUCION_LIBRE_BLOQUEADA');
    expect(prestamo(db).estado).toBe('EN_CURSO');
  });

  it('[US-13] CA9 ZONA_PROHIBIDA antes que DEVOLUCION_LIBRE_BLOQUEADA', async () => {
    // GIVEN
    const { db, app } = montar();
    LIBRES(db, 'u2', 3);
    PRE(db, 'u2', 'P-001', 'ST-01', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u2', { zonaId: 'Z-02' });
    // THEN
    esperarError(res, 409, 'ZONA_PROHIBIDA');
    expect(res.body.code).not.toBe('DEVOLUCION_LIBRE_BLOQUEADA');
    const control = await devolver(app, 'u2', { zonaId: 'Z-03' });
    esperarError(control, 409, 'DEVOLUCION_LIBRE_BLOQUEADA');
  });

  it('[US-13] CA9b orden en la función pura', () => {
    // GIVEN
    const base = { usuarioId: 'u2', titularId: 'u2', devolucionesLibresEnVentana: 3 };
    // WHEN
    const bici = validarDevolucionLibre({ ...base, tipo: 'BICI', zona: { tipo: 'PROHIBIDA' } });
    const prohibida = validarDevolucionLibre({ ...base, tipo: 'PATINETE', zona: { tipo: 'PROHIBIDA' } });
    const bloqueada = validarDevolucionLibre({ ...base, tipo: 'PATINETE', zona: { tipo: 'LIBRE' } });
    const noTitular = validarDevolucionLibre({
      ...base,
      usuarioId: 'u1',
      tipo: 'BICI',
      zona: { tipo: 'PROHIBIDA' },
    });
    // THEN
    expect(bici).toBe('DEVOLUCION_LIBRE_NO_PERMITIDA');
    expect(prohibida).toBe('ZONA_PROHIBIDA');
    expect(bloqueada).toBe('DEVOLUCION_LIBRE_BLOQUEADA');
    expect(noTitular).toBe('NO_ES_TITULAR');
  });

  it('[US-13] CA10 la devolución en estación no cuenta como libre', async () => {
    // GIVEN
    const { db, app } = montar();
    LIBRES(db, 'u2', 2);
    PRE(db, 'u2', 'P-017', 'ST-06', '2026-12-01T08:40:00.000Z');
    // WHEN
    const primera = await devolver(app, 'u2', { estacionId: 'ST-05' });
    PRE(db, 'u2', 'P-001', 'ST-01', '2026-12-01T08:40:00.000Z', 2);
    const segunda = await devolverId(app, 'PRE-T2', 'u2', { zonaId: 'Z-03' });
    // THEN
    expect(primera.status).toBe(200);
    expect(primera.body.estado).toBe('FINALIZADO');
    expect(primera.body.estacionDestinoId).toBe('ST-05');
    expect(primera.body.minutos).toBe(10);
    const v = vehiculo(db, 'P-017');
    expect(v.estado).toBe('DISPONIBLE');
    expect(v.estacion_id).toBe('ST-05');
    expect(v.zona_id).toBeNull();
    expect(v.bateria).toBe(17);
    expect(prestamo(db).zona_destino_id).toBeNull();
    expect(segunda.status).toBe(200);
  });

  it('[US-13] CA11 sin estacionId ni zonaId', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'B-001', 'ST-01', '2026-12-01T08:10:00.000Z');
    // WHEN
    const res = await devolver(app, 'u1', {});
    // THEN
    esperarError(res, 422, 'VALIDATION_ERROR');
    expect(prestamo(db).estado).toBe('EN_CURSO');
    const control = await devolver(app, 'u1', { estacionId: 'ST-05' });
    expect(control.status).toBe(200);
  });

  it('[US-13] CA12 zona inexistente', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-017', 'ST-06', '2026-12-01T08:40:00.000Z');
    // WHEN
    const res = await devolver(app, 'u1', { zonaId: 'Z-99' });
    // THEN
    esperarError(res, 422, 'VALIDATION_ERROR');
    expect(res.body.code).not.toBe('ZONA_PROHIBIDA');
    const p = prestamo(db);
    expect(p.estado).toBe('EN_CURSO');
    expect(p.fin).toBeNull();
    expect(vehiculo(db, 'P-017').estado).toBe('EN_USO');
    const otro = await devolver(app, 'u2', { zonaId: 'Z-99' });
    esperarError(otro, 422, 'VALIDATION_ERROR');
    const control = await devolver(app, 'u1', { zonaId: 'Z-01' });
    expect(control.status).toBe(200);
  });

  it('[US-13] CA13 estacionId y zonaId a la vez', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1', 'P-017', 'ST-06', '2026-12-01T08:40:00.000Z');
    const ambos = { estacionId: 'ST-05', zonaId: 'Z-01' };
    // WHEN
    const res = await devolver(app, 'u1', ambos);
    // THEN
    esperarError(res, 422, 'VALIDATION_ERROR');
    const p = prestamo(db);
    expect(p.estado).toBe('EN_CURSO');
    expect(p.fin).toBeNull();
    expect(vehiculo(db, 'P-017').estado).toBe('EN_USO');
    const otro = await devolver(app, 'u2', ambos);
    esperarError(otro, 422, 'VALIDATION_ERROR');
    const control = await devolver(app, 'u1', { estacionId: 'ST-05' });
    expect(control.status).toBe(200);
  });
});
