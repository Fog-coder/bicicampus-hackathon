import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { reservasACaducar } from '../src/domain/reservas.js';

type Db = ReturnType<typeof openDb>;

function montar(hora: string) {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date(hora));
  return { db, app };
}

const mantenimiento = (app: ReturnType<typeof createApp>) =>
  request(app).post('/api/mantenimiento/ejecutar');

// Filas extra del design.md
function insertarReserva(db: Db, estado: 'ACTIVA' | 'CONSUMIDA') {
  db.prepare(
    `INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES ('RES-T1', 'P-002', 'u1', '2026-12-01T08:10:00.000Z', '2026-12-01T08:20:00.000Z', ?)`,
  ).run(estado);
}

function RES(db: Db) {
  insertarReserva(db, 'ACTIVA');
  db.prepare(`UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = 'P-002'`).run();
}

function CONS(db: Db) {
  insertarReserva(db, 'CONSUMIDA');
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido) VALUES ('PRE-T1', 'BC-T001', 'P-002', 'u1', 'ST-01', NULL, '2026-12-01T08:15:00.000Z', NULL, NULL, 'EN_CURSO', 0)`,
  ).run();
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'P-002'`).run();
}

const estadoReserva = (db: Db) =>
  (db.prepare(`SELECT estado FROM reserva WHERE id = 'RES-T1'`).get() as { estado: string }).estado;
const vehiculo = (db: Db) =>
  db.prepare(`SELECT estado, estacion_id FROM vehiculo WHERE id = 'P-002'`).get() as {
    estado: string;
    estacion_id: string | null;
  };

describe('[US-8] Caducar reservas vencidas', () => {
  it('[US-8] CA1 la reserva caducada libera el vehículo', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:21:00+01:00');
    RES(db);
    // WHEN
    const res = await mantenimiento(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reservasCaducadas: ['RES-T1'] });
    expect(estadoReserva(db)).toBe('CADUCADA');
    expect(vehiculo(db).estado).toBe('DISPONIBLE');
    expect(vehiculo(db).estacion_id).toBe('ST-01');
  });

  it('[US-8] CA1b límite de vencimiento en la función pura', () => {
    // GIVEN
    const reservas = [
      { id: 'RES-A', estado: 'ACTIVA' as const, expiraEn: new Date('2026-12-01T08:20:00.000Z') },
      { id: 'RES-B', estado: 'ACTIVA' as const, expiraEn: new Date('2026-12-01T08:20:00.001Z') },
    ];
    // WHEN
    const antes = reservasACaducar(reservas, new Date('2026-12-01T08:19:59.999Z'));
    const justo = reservasACaducar(reservas, new Date('2026-12-01T08:20:00.000Z'));
    // THEN
    expect(antes).toEqual([]);
    expect(justo).toEqual(['RES-A']);
  });

  it('[US-8] CA2 desbloquear tras la caducidad', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:21:00+01:00');
    RES(db);
    const mant = await mantenimiento(app);
    expect(mant.status).toBe(200);
    expect(mant.body.reservasCaducadas).toEqual(['RES-T1']);
    // WHEN
    const res = await request(app)
      .post('/api/vehiculos/P-002/desbloquear')
      .set('X-Usuario-Id', 'u1');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('RESERVA_CADUCADA');
    const n = db.prepare(`SELECT COUNT(*) AS n FROM prestamo`).get() as { n: number };
    expect(n.n).toBe(0);
  });

  it('[US-8] CA3 una reserva vigente no caduca', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:19:00+01:00');
    RES(db);
    // WHEN
    const res = await mantenimiento(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reservasCaducadas: [] });
    expect(estadoReserva(db)).toBe('ACTIVA');
    expect(vehiculo(db).estado).toBe('RESERVADO');
  });

  it('[US-8] CA4 una reserva consumida no se toca', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:21:00+01:00');
    CONS(db);
    // WHEN
    const res = await mantenimiento(app);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reservasCaducadas: [] });
    expect(vehiculo(db).estado).toBe('EN_USO');
    expect(vehiculo(db).estacion_id).toBeNull();
    expect(estadoReserva(db)).toBe('CONSUMIDA');
  });

  it('[US-8] CA5 tras caducar, otra persona puede reservar', async () => {
    // GIVEN
    const { db, app } = montar('2026-12-01T09:21:00+01:00');
    RES(db);
    const control = await request(app)
      .post('/api/vehiculos/P-002/reservar')
      .set('X-Usuario-Id', 'u2');
    expect(control.status).toBe(409);
    expect(control.body.code).toBe('VEHICULO_NO_DISPONIBLE');
    const mant = await mantenimiento(app);
    expect(mant.status).toBe(200);
    // WHEN
    const res = await request(app)
      .post('/api/vehiculos/P-002/reservar')
      .set('X-Usuario-Id', 'u2');
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('P-002');
    expect(res.body.usuarioId).toBe('u2');
    expect(res.body.estado).toBe('ACTIVA');
    expect(vehiculo(db).estado).toBe('RESERVADO');
    expect(estadoReserva(db)).toBe('CADUCADA');
  });
});
