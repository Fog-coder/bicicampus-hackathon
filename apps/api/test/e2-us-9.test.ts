import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { calcularMinutos, validarDevolucion } from '../src/domain/prestamos.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T09:50:00+01:00';

function montar(hora = RELOJ) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(hora));
  return { db, app };
}

const devolver = (
  app: ReturnType<typeof createApp>,
  usuario: string,
  body: Record<string, unknown>,
) => request(app).post('/api/prestamos/PRE-T1/devolver').set('X-Usuario-Id', usuario).send(body);

// Filas extra del design.md
function PRE(db: Db, usuario = 'u1', inicio = '2026-12-01T08:10:00.000Z') {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'B-001', ?, 'ST-01', NULL, ?, NULL, NULL, 'EN_CURSO', 0)`,
  ).run(usuario, inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'B-001'`).run();
}

function LLENA(db: Db) {
  const ins = db.prepare(
    `INSERT INTO vehiculo (id, tipo, estacion_id, estado, bateria) VALUES (?, 'BICI', 'ST-07', 'DISPONIBLE', NULL)`,
  );
  for (const id of ['B-901', 'B-902', 'B-903', 'B-904', 'B-905', 'B-906']) ins.run(id);
}

const prestamo = (db: Db) =>
  db.prepare(`SELECT * FROM prestamo WHERE id = 'PRE-T1'`).get() as Record<string, unknown>;
const vehiculo = (db: Db, id: string) =>
  db.prepare(`SELECT * FROM vehiculo WHERE id = ?`).get(id) as Record<string, unknown>;

function esperarError(res: request.Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(res.body.code).toBe(code);
  expect(typeof res.body.message).toBe('string');
  expect(res.body.message.length).toBeGreaterThan(0);
}

describe('[US-9] Devolver el vehículo', () => {
  it('[US-9] CA1 devolución correcta', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db);
    // WHEN
    const res = await devolver(app, 'u1', { estacionId: 'ST-05' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('PRE-T1');
    expect(res.body.codigo).toBe('BC-T001');
    expect(res.body.vehiculoId).toBe('B-001');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.estacionOrigenId).toBe('ST-01');
    expect(res.body.estacionDestinoId).toBe('ST-05');
    expect(res.body.inicio).toBe('2026-12-01T08:10:00.000Z');
    expect(res.body.fin).toBe('2026-12-01T08:50:00.000Z');
    expect(res.body.minutos).toBe(40);
    expect(res.body.estado).toBe('FINALIZADO');
    expect(res.body.excedido).toBe(false);
    const p = prestamo(db);
    expect(p.estado).toBe('FINALIZADO');
    expect(p.minutos).toBe(40);
    expect(p.estacion_destino_id).toBe('ST-05');
    expect(new Date(p.fin as string).getTime()).toBe(new Date('2026-12-01T09:50:00+01:00').getTime());
    const v = vehiculo(db, 'B-001');
    expect(v.estado).toBe('DISPONIBLE');
    expect(v.estacion_id).toBe('ST-05');
  });

  it('[US-9] CA2 los minutos se redondean hacia arriba', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T08:50:30.000Z');
    PRE(db, 'u1', '2026-12-01T08:10:00.000Z');
    // WHEN
    const res = await devolver(app, 'u1', { estacionId: 'ST-05' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(41);
    expect(res.body.estado).toBe('FINALIZADO');
  });

  it('[US-9] CA2b redondeo en la función pura', () => {
    // GIVEN
    const inicio = new Date('2026-12-01T08:10:00.000Z');
    // WHEN
    const exacto = calcularMinutos(inicio, new Date('2026-12-01T08:50:00.000Z'));
    const milis = calcularMinutos(inicio, new Date('2026-12-01T08:50:00.001Z'));
    const igual = calcularMinutos(inicio, new Date('2026-12-01T08:10:00.000Z'));
    // THEN
    expect(exacto).toBe(40);
    expect(milis).toBe(41);
    expect(igual).toBe(0);
  });

  it('[US-9] CA3 otro usuario no puede devolver', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1');
    // WHEN
    const res = await devolver(app, 'u2', { estacionId: 'ST-05' });
    // THEN
    esperarError(res, 409, 'NO_ES_TITULAR');
    const p = prestamo(db);
    expect(p.estado).toBe('EN_CURSO');
    expect(p.fin).toBeNull();
    const v = vehiculo(db, 'B-001');
    expect(v.estado).toBe('EN_USO');
    expect(v.estacion_id).toBeNull();
  });

  it('[US-9] CA4 estación en obras', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db);
    // WHEN
    const res = await devolver(app, 'u1', { estacionId: 'ST-09' });
    // THEN
    esperarError(res, 409, 'ESTACION_NO_OPERATIVA');
    expect(prestamo(db).estado).toBe('EN_CURSO');
  });

  it('[US-9] CA5 estación inexistente', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db);
    // WHEN
    const res = await devolver(app, 'u1', { estacionId: 'ST-99' });
    // THEN
    esperarError(res, 409, 'ESTACION_NO_OPERATIVA');
    expect(prestamo(db).estado).toBe('EN_CURSO');
  });

  it('[US-9] CA6 estación sin docks libres', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db);
    LLENA(db);
    // WHEN
    const res = await devolver(app, 'u1', { estacionId: 'ST-07' });
    // THEN
    esperarError(res, 409, 'ESTACION_LLENA');
    expect(prestamo(db).estado).toBe('EN_CURSO');
    const v = vehiculo(db, 'B-001');
    expect(v.estado).toBe('EN_USO');
    expect(v.estacion_id).toBeNull();
  });

  it('[US-9] CA6b límite del dock libre en la función pura', () => {
    // GIVEN
    const base = { usuarioId: 'u1', titularId: 'u1', estacion: { activa: true } };
    // WHEN
    const conUno = validarDevolucion({ ...base, docksLibres: 1 });
    const conCero = validarDevolucion({ ...base, docksLibres: 0 });
    // THEN
    expect(conUno).toBeNull();
    expect(conCero).toBe('ESTACION_LLENA');
  });

  it('[US-9] CA7 R7 antes que R8', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db, 'u1');
    // WHEN
    const res = await devolver(app, 'u2', { estacionId: 'ST-09' });
    // THEN
    esperarError(res, 409, 'NO_ES_TITULAR');
    expect(res.body.code).not.toBe('ESTACION_NO_OPERATIVA');
  });

  it('[US-9] CA8 devolver después del cierre del servicio', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T21:30:00.000Z');
    PRE(db, 'u1', '2026-12-01T20:00:00.000Z');
    // WHEN
    const res = await devolver(app, 'u1', { estacionId: 'ST-05' });
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('FINALIZADO');
    expect(res.body.minutos).toBe(90);
    expect(prestamo(db).estado).toBe('FINALIZADO');
  });

  it('[US-9] CA9 al devolver, el usuario queda libre', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db);
    const dev = await devolver(app, 'u1', { estacionId: 'ST-05' });
    expect(dev.status).toBe(200);
    // WHEN
    const res = await request(app).post('/api/vehiculos/B-002/reservar').set('X-Usuario-Id', 'u1');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-002');
    expect(res.body.usuarioId).toBe('u1');
  });

  it('[US-9] CA10 sin estacionId', async () => {
    // GIVEN
    const { db, app } = montar();
    PRE(db);
    // WHEN
    const res = await devolver(app, 'u1', {});
    // THEN
    esperarError(res, 422, 'VALIDATION_ERROR');
    expect(prestamo(db).estado).toBe('EN_CURSO');
    const control = await devolver(app, 'u1', { estacionId: 'ST-05' });
    expect(control.status).toBe(200);
  });
});
