import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import {
  esDuplicada,
  gravedadDeTipo,
  superaLimiteDiario,
  validarReporte,
} from '../src/domain/incidencias.js';

type Db = ReturnType<typeof openDb>;

const RELOJ = '2026-12-01T08:10:00.000Z'; // martes 1-dic, 09:10 Madrid (UTC+1)
const HOY = '2026-12-01T07:00:00.000Z';

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
  return { db, app };
}

// PREVIAS(usuario, n, creada_en) del design.md
const PREVIAS_FILAS = [
  ['INC-T1', 'B-011', 'LUCES', 'LEVE'],
  ['INC-T2', 'B-012', 'CADENA', 'LEVE'],
  ['INC-T3', 'B-013', 'OTRO', 'LEVE'],
  ['INC-T4', 'B-014', 'FRENOS', 'GRAVE'],
  ['INC-T5', 'B-015', 'PINCHAZO', 'GRAVE'],
] as const;

function PREVIAS(db: Db, usuarioId: string, n: number, creadaEn: string) {
  for (const [id, vehiculoId, tipo, gravedad] of PREVIAS_FILAS.slice(0, n)) {
    db.prepare(
      `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en) VALUES (?, ?, ?, ?, ?, 'Incidencia previa', 'ABIERTA', ?, NULL)`,
    ).run(id, vehiculoId, usuarioId, tipo, gravedad, creadaEn);
  }
}

function RESUELTA_U1(db: Db) {
  db.prepare(
    `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en) VALUES ('INC-T9', 'B-004', 'u1', 'LUCES', 'LEVE', 'Luz trasera no enciende', 'RESUELTA', '2026-11-29T09:00:00.000Z', '2026-11-30T09:00:00.000Z')`,
  ).run();
}

const reportar = (
  app: ReturnType<typeof createApp>,
  usuarioId: string,
  vehiculoId: string,
  cuerpo: Record<string, unknown>,
) =>
  request(app).post(`/api/vehiculos/${vehiculoId}/incidencias`).set('X-Usuario-Id', usuarioId).send(cuerpo);

const filas = (db: Db) => (db.prepare(`SELECT COUNT(*) AS n FROM incidencia`).get() as { n: number }).n;

describe('[US-26] Reportar una incidencia', () => {
  it('[US-26] CA1 incidencia leve registrada (tipo y gravedad)', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-004', { tipo: 'LUCES', descripcion: 'Luz trasera no enciende' });
    // THEN
    expect(res.status).toBe(201);
    expect(typeof res.body.id).toBe('string');
    expect(res.body.id.length).toBeGreaterThan(0);
    expect(res.body.vehiculoId).toBe('B-004');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.tipo).toBe('LUCES');
    expect(res.body.descripcion).toBe('Luz trasera no enciende');
    expect(res.body.gravedad).toBe('LEVE');
    expect(res.body.estado).toBe('ABIERTA');
    expect(res.body.creadaEn).toBe(RELOJ);
    expect(res.body.resueltaEn).toBeNull();
    expect(filas(db)).toBe(2);
    const nueva = db.prepare(`SELECT * FROM incidencia WHERE id = ?`).get(res.body.id) as Record<string, unknown>;
    expect(nueva.estado).toBe('ABIERTA');
    expect(nueva.resuelta_en).toBeNull();
  });

  it('[US-26] CA2 incidencia grave registrada (tipo y gravedad)', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-003', { tipo: 'PINCHAZO', descripcion: 'Rueda delantera pinchada' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-003');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.tipo).toBe('PINCHAZO');
    expect(res.body.gravedad).toBe('GRAVE');
    expect(res.body.estado).toBe('ABIERTA');
  });

  it('[US-26] CA3 descripción demasiado corta', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-005', { tipo: 'OTRO', descripcion: 'mal' });
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('DESCRIPCION_INVALIDA');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(filas(db)).toBe(1);
  });

  it('[US-26] CA4 límites de longitud de la descripción', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const r5 = await reportar(app, 'u1', 'B-005', { tipo: 'OTRO', descripcion: 'abcde' });
    const r200 = await reportar(app, 'u1', 'B-006', { tipo: 'OTRO', descripcion: 'a'.repeat(200) });
    const r4 = await reportar(app, 'u1', 'B-007', { tipo: 'OTRO', descripcion: 'abcd' });
    const r201 = await reportar(app, 'u1', 'B-007', { tipo: 'OTRO', descripcion: 'a'.repeat(201) });
    // THEN
    expect(r5.status).toBe(201);
    expect(r5.body.gravedad).toBe('LEVE');
    expect(r200.status).toBe(201);
    expect(r4.status).toBe(422);
    expect(r4.body.code).toBe('DESCRIPCION_INVALIDA');
    expect(r201.status).toBe(422);
    expect(r201.body.code).toBe('DESCRIPCION_INVALIDA');
    expect(filas(db)).toBe(3);
  });

  it('[US-26] CA5 descripción ausente', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-005', { tipo: 'OTRO' });
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('DESCRIPCION_INVALIDA');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(filas(db)).toBe(1);
  });

  it('[US-26] CA6 batería en una bici', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-005', { tipo: 'BATERIA', descripcion: 'Sin batería' });
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('TIPO_NO_APLICABLE');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(filas(db)).toBe(1);
  });

  it('[US-26] CA7 batería en un patinete', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'P-001', { tipo: 'BATERIA', descripcion: 'No carga la batería' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('P-001');
    expect(res.body.tipo).toBe('BATERIA');
    expect(res.body.gravedad).toBe('LEVE');
  });

  it('[US-26] CA8 incidencia duplicada del mismo usuario', async () => {
    // GIVEN
    const { db, app } = montar();
    const primera = await reportar(app, 'u1', 'B-004', { tipo: 'LUCES', descripcion: 'Luz trasera no enciende' });
    expect(primera.status).toBe(201);
    // WHEN
    const res = await reportar(app, 'u1', 'B-004', { tipo: 'LUCES', descripcion: 'Luz trasera sigue apagada' });
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('INCIDENCIA_DUPLICADA');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(filas(db)).toBe(2);
  });

  it('[US-26] CA9 la duplicada deja de contar cuando la suya está resuelta', async () => {
    // GIVEN
    const { db, app } = montar();
    RESUELTA_U1(db);
    // WHEN
    const res = await reportar(app, 'u1', 'B-004', { tipo: 'LUCES', descripcion: 'Luz trasera no enciende' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-004');
    expect(res.body.tipo).toBe('LUCES');
    expect(res.body.estado).toBe('ABIERTA');
  });

  it('[US-26] CA10 la regla de duplicada es por usuario', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-060', { tipo: 'FRENOS', descripcion: 'Frenos sin respuesta' });
    const control = await reportar(app, 'u2', 'B-060', { tipo: 'FRENOS', descripcion: 'Frenos sin respuesta' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-060');
    expect(res.body.usuarioId).toBe('u1');
    expect(res.body.tipo).toBe('FRENOS');
    expect(res.body.gravedad).toBe('GRAVE');
    expect(control.status).toBe(409);
    expect(control.body.code).toBe('INCIDENCIA_DUPLICADA');
  });

  it('[US-26] CA11 sexta incidencia del día', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIAS(db, 'u1', 5, HOY);
    // WHEN
    const res = await reportar(app, 'u1', 'B-010', { tipo: 'OTRO', descripcion: 'Sexta incidencia' });
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('LIMITE_INCIDENCIAS');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(filas(db)).toBe(6);
  });

  it('[US-26] CA12 quinta incidencia del día permitida', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIAS(db, 'u1', 4, HOY);
    // WHEN
    const res = await reportar(app, 'u1', 'B-010', { tipo: 'CADENA', descripcion: 'Quinta incidencia' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.vehiculoId).toBe('B-010');
    expect(res.body.tipo).toBe('CADENA');
    expect(res.body.gravedad).toBe('LEVE');
  });

  it('[US-26] CA13 el límite se cuenta por día natural en Madrid', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIAS(db, 'u1', 5, '2026-11-30T22:50:00.000Z'); // 23:50 del 30-nov en Madrid
    const ctrl = montar();
    PREVIAS(ctrl.db, 'u1', 5, '2026-11-30T23:30:00.000Z'); // 00:30 del 1-dic en Madrid
    // WHEN
    const res = await reportar(app, 'u1', 'B-010', { tipo: 'OTRO', descripcion: 'Incidencia del día' });
    const control = await reportar(ctrl.app, 'u1', 'B-010', { tipo: 'OTRO', descripcion: 'Incidencia del día' });
    // THEN
    expect(res.status).toBe(201);
    expect(control.status).toBe(409);
    expect(control.body.code).toBe('LIMITE_INCIDENCIAS');
  });

  it('[US-26] CA14 el límite es por usuario', async () => {
    // GIVEN
    const { db, app } = montar();
    PREVIAS(db, 'u1', 5, HOY);
    // WHEN
    const res = await reportar(app, 'u2', 'B-010', { tipo: 'OTRO', descripcion: 'Incidencia de u2' });
    // THEN
    expect(res.status).toBe(201);
    expect(res.body.usuarioId).toBe('u2');
  });

  it('[US-26] CA15 tipo fuera del catálogo', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await reportar(app, 'u1', 'B-005', { tipo: 'RUIDO', descripcion: 'Hace un ruido raro' });
    const filasTrasRechazo = filas(db);
    const control = await reportar(app, 'u1', 'B-005', { tipo: 'OTRO', descripcion: 'Hace un ruido raro' });
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(filasTrasRechazo).toBe(1);
    expect(control.status).toBe(201);
  });
});

describe('[US-26] Funciones puras de domain/incidencias', () => {
  const now = new Date(RELOJ);
  const fechas = (iso: string, n: number) => Array.from({ length: n }, () => new Date(iso));

  it('[US-26] unidad gravedadDeTipo deriva la gravedad del tipo', () => {
    // GIVEN / WHEN / THEN
    expect(gravedadDeTipo('LUCES')).toBe('LEVE');
    expect(gravedadDeTipo('PINCHAZO')).toBe('GRAVE');
    expect(gravedadDeTipo('FRENOS')).toBe('GRAVE');
    expect(gravedadDeTipo('BATERIA')).toBe('LEVE');
    expect(gravedadDeTipo('CADENA')).toBe('LEVE');
    expect(gravedadDeTipo('OTRO')).toBe('LEVE');
  });

  it('[US-26] unidad esDuplicada ignora las incidencias RESUELTA', () => {
    // GIVEN / WHEN / THEN
    expect(esDuplicada([{ vehiculoId: 'B-004', tipo: 'LUCES', estado: 'ABIERTA' }], 'B-004', 'LUCES')).toBe(true);
    expect(esDuplicada([{ vehiculoId: 'B-004', tipo: 'LUCES', estado: 'RESUELTA' }], 'B-004', 'LUCES')).toBe(false);
  });

  it('[US-26] unidad superaLimiteDiario cuenta por día natural de Madrid', () => {
    // GIVEN / WHEN / THEN
    expect(superaLimiteDiario(fechas('2026-12-01T07:00:00.000Z', 5), now)).toBe(true);
    expect(superaLimiteDiario(fechas('2026-12-01T07:00:00.000Z', 4), now)).toBe(false);
    expect(superaLimiteDiario(fechas('2026-11-30T22:50:00.000Z', 5), now)).toBe(false);
    expect(superaLimiteDiario(fechas('2026-11-30T23:30:00.000Z', 5), now)).toBe(true);
  });

  it('[US-26] unidad validarReporte devuelve el primer fallo o null', () => {
    // GIVEN
    const bici = { id: 'B-005', tipo: 'BICI' as const };
    const patinete = { id: 'P-001', tipo: 'PATINETE' as const };
    const previa = (vehiculoId: string, tipo: 'LUCES' | 'OTRO', estado: 'ABIERTA' | 'RESUELTA', iso = HOY) => ({
      vehiculoId,
      tipo,
      estado,
      creadaEn: new Date(iso),
    });
    // WHEN / THEN
    expect(
      validarReporte({ now, tipo: 'BATERIA', descripcion: 'Sin batería', vehiculo: bici, propias: [] }),
    ).toBe('TIPO_NO_APLICABLE');
    expect(
      validarReporte({ now, tipo: 'BATERIA', descripcion: 'No carga la batería', vehiculo: patinete, propias: [] }),
    ).toBeNull();
    expect(
      validarReporte({
        now,
        tipo: 'LUCES',
        descripcion: 'Luz trasera sigue apagada',
        vehiculo: { id: 'B-004', tipo: 'BICI' },
        propias: [previa('B-004', 'LUCES', 'ABIERTA')],
      }),
    ).toBe('INCIDENCIA_DUPLICADA');
    expect(
      validarReporte({
        now,
        tipo: 'OTRO',
        descripcion: 'Sexta incidencia',
        vehiculo: { id: 'B-010', tipo: 'BICI' },
        propias: Array.from({ length: 5 }, (_, i) => previa(`B-01${i + 1}`, 'OTRO', 'ABIERTA')),
      }),
    ).toBe('LIMITE_INCIDENCIAS');
  });
});
