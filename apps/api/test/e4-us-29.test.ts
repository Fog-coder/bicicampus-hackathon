import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { ordenarCola } from '../src/domain/incidencias.js';

type Db = ReturnType<typeof openDb>;

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00'));
  return { db, app };
}

// Filas extra del design.md.
const EXTRA: Record<string, unknown[]> = {
  'INC-T1': ['INC-T1', 'B-004', 'u1', 'LUCES', 'LEVE', 'Luz trasera no enciende', 'ABIERTA', '2026-11-30T10:00:00.000Z', null],
  'INC-T2': ['INC-T2', 'B-003', 'u1', 'PINCHAZO', 'GRAVE', 'Rueda delantera pinchada', 'ABIERTA', '2026-12-01T08:10:00.000Z', null],
  'INC-T3': ['INC-T3', 'B-005', 'u1', 'LUCES', 'LEVE', 'Luz trasera floja', 'ABIERTA', '2026-11-29T08:00:00.000Z', null],
  'INC-T4': ['INC-T4', 'B-004', 'u1', 'LUCES', 'LEVE', 'Luz trasera no enciende', 'EN_REPARACION', '2026-11-30T10:00:00.000Z', null],
};

function insertar(db: Db, ...ids: string[]) {
  const st = db.prepare(
    `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const id of ids) st.run(...EXTRA[id]!);
}

const cola = (app: ReturnType<typeof createApp>, usuario: string, query = '?estado=ABIERTA') =>
  request(app).get(`/api/incidencias${query}`).set('X-Usuario-Id', usuario);

describe('[US-29] Ver la cola de incidencias', () => {
  it('[US-29] CA1 cola con el dato semilla', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await cola(app, 'u4');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      id: 'INC-01',
      vehiculoId: 'B-060',
      tipo: 'FRENOS',
      gravedad: 'GRAVE',
      estado: 'ABIERTA',
      usuarioId: 'u2',
      descripcion: 'Freno trasero sin respuesta',
      creadaEn: '2026-11-29T09:00:00.000Z',
      resueltaEn: null,
    });
  });

  it('[US-29] CA2 la cola filtra por estado', async () => {
    // GIVEN
    const { db, app } = montar();
    insertar(db, 'INC-T4');
    // WHEN
    const res = await cola(app, 'u4', '?estado=EN_REPARACION');
    const control = await cola(app, 'u4', '?estado=ABIERTA');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ id: 'INC-T4', vehiculoId: 'B-004', estado: 'EN_REPARACION' });
    expect(control.status).toBe(200);
    expect(control.body).toHaveLength(1);
    expect(control.body[0].id).toBe('INC-01');
  });

  it('[US-29] CA3 orden por gravedad y luego antigüedad', async () => {
    // GIVEN
    const { db, app } = montar();
    insertar(db, 'INC-T1', 'INC-T2');
    // WHEN
    const res = await cola(app, 'u4');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body.map((i: { vehiculoId: string }) => i.vehiculoId)).toEqual(['B-060', 'B-003', 'B-004']);
  });

  it('[US-29] CA4 una leve antigua va detrás de una grave reciente', async () => {
    // GIVEN
    const { db, app } = montar();
    insertar(db, 'INC-T2', 'INC-T3');
    // WHEN
    const res = await cola(app, 'u4');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body.map((i: { vehiculoId: string }) => i.vehiculoId)).toEqual(['B-060', 'B-003', 'B-005']);
  });

  it('[US-29] CA5 un USUARIO no puede ver la cola', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await cola(app, 'u1', '');
    const control = await cola(app, 'u4');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROL_NO_AUTORIZADO');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(control.status).toBe(200);
  });

  it('[US-29] CA6 un GESTOR no puede ver la cola', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await cola(app, 'u5', '');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROL_NO_AUTORIZADO');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
  });

  it('[US-29] CA7 estado fuera del ciclo de vida', async () => {
    // GIVEN
    const { app } = montar();
    // WHEN
    const res = await cola(app, 'u4', '?estado=CERRADA');
    const control = await cola(app, 'u4');
    // THEN
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(control.status).toBe(200);
  });
});

describe('[US-29] Funciones puras de domain/incidencias', () => {
  const d = (s: string) => new Date(`2026-${s}T10:00:00.000Z`);

  it('[US-29] unidad ordenarCola pone GRAVE antes que LEVE y luego por antigüedad sin mutar', () => {
    const entrada = [
      { id: 'a', gravedad: 'LEVE' as const, creadaEn: d('11-30') },
      { id: 'b', gravedad: 'GRAVE' as const, creadaEn: d('11-29') },
      { id: 'c', gravedad: 'GRAVE' as const, creadaEn: d('12-01') },
    ];
    expect(ordenarCola(entrada).map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(entrada.map((i) => i.id)).toEqual(['a', 'b', 'c']);

    const dos = [
      { id: 'x', gravedad: 'LEVE' as const, creadaEn: d('11-29') },
      { id: 'y', gravedad: 'GRAVE' as const, creadaEn: d('12-01') },
    ];
    expect(ordenarCola(dos).map((i) => i.id)).toEqual(['y', 'x']);
  });
});
