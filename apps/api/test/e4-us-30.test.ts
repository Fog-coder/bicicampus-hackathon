import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { validarCambioEstado } from '../src/domain/incidencias.js';

type FilaIncidencia = { estado: string; resuelta_en: string | null };

function montar() {
  const db = openDb(':memory:');
  seed(db);
  const app = createApp(db, () => new Date('2026-12-01T09:10:00+01:00')); // 08:10Z
  return { db, app };
}

const fila = (db: ReturnType<typeof openDb>) =>
  db.prepare(`SELECT estado, resuelta_en FROM incidencia WHERE id = 'INC-01'`).get() as FilaIncidencia | undefined;

const patch = (app: ReturnType<typeof createApp>, usuario: string, estado: string) =>
  request(app).patch('/api/incidencias/INC-01').set('X-Usuario-Id', usuario).send({ estado });

describe('[US-30] Cambiar el estado de una incidencia', () => {
  it('[US-30] CA1 de ABIERTA a EN_REPARACION', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await patch(app, 'u4', 'EN_REPARACION');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 'INC-01',
      vehiculoId: 'B-060',
      usuarioId: 'u2',
      tipo: 'FRENOS',
      gravedad: 'GRAVE',
      descripcion: 'Freno trasero sin respuesta',
      estado: 'EN_REPARACION',
      creadaEn: '2026-11-29T09:00:00.000Z',
      resueltaEn: null,
    });
    expect(fila(db)?.estado).toBe('EN_REPARACION');
    expect(fila(db)?.resuelta_en).toBeNull();
  });

  it('[US-30] CA2 de EN_REPARACION a RESUELTA', async () => {
    // GIVEN
    const { db, app } = montar();
    db.prepare(`UPDATE incidencia SET estado = 'EN_REPARACION' WHERE id = 'INC-01'`).run();
    // WHEN
    const res = await patch(app, 'u4', 'RESUELTA');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('INC-01');
    expect(res.body.estado).toBe('RESUELTA');
    expect(res.body.resueltaEn).toBe('2026-12-01T08:10:00.000Z');
    expect(res.body.creadaEn).toBe('2026-11-29T09:00:00.000Z');
    expect(fila(db)?.estado).toBe('RESUELTA');
    expect(fila(db)?.resuelta_en).toBe('2026-12-01T08:10:00.000Z');
  });

  it('[US-30] CA3 no se puede saltar de ABIERTA a RESUELTA', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await patch(app, 'u4', 'RESUELTA');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TRANSICION_INVALIDA');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(fila(db)?.estado).toBe('ABIERTA');
    expect(fila(db)?.resuelta_en).toBeNull();
  });

  it('[US-30] CA4 no se puede volver de EN_REPARACION a ABIERTA', async () => {
    // GIVEN
    const { db, app } = montar();
    db.prepare(`UPDATE incidencia SET estado = 'EN_REPARACION' WHERE id = 'INC-01'`).run();
    // WHEN
    const res = await patch(app, 'u4', 'ABIERTA');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TRANSICION_INVALIDA');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(fila(db)?.estado).toBe('EN_REPARACION');
  });

  it('[US-30] CA5 una incidencia resuelta no se reabre', async () => {
    // GIVEN
    const { db, app } = montar();
    db.prepare(
      `UPDATE incidencia SET estado = 'RESUELTA', resuelta_en = '2026-11-30T09:00:00.000Z' WHERE id = 'INC-01'`,
    ).run();
    // WHEN
    const res = await patch(app, 'u4', 'EN_REPARACION');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TRANSICION_INVALIDA');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(fila(db)?.estado).toBe('RESUELTA');
    expect(fila(db)?.resuelta_en).toBe('2026-11-30T09:00:00.000Z');
  });

  it('[US-30] CA3b transiciones permitidas en la función pura', () => {
    // GIVEN
    const rol = 'OPERARIO' as const;
    // WHEN
    const r = (actual: 'ABIERTA' | 'EN_REPARACION' | 'RESUELTA', destino: 'ABIERTA' | 'EN_REPARACION' | 'RESUELTA') =>
      validarCambioEstado({ rol, actual, destino });
    // THEN
    expect(r('ABIERTA', 'EN_REPARACION')).toBeNull();
    expect(r('EN_REPARACION', 'RESUELTA')).toBeNull();
    expect(r('ABIERTA', 'RESUELTA')).toBe('TRANSICION_INVALIDA');
    expect(r('EN_REPARACION', 'ABIERTA')).toBe('TRANSICION_INVALIDA');
    expect(r('RESUELTA', 'EN_REPARACION')).toBe('TRANSICION_INVALIDA');
    expect(r('RESUELTA', 'ABIERTA')).toBe('TRANSICION_INVALIDA');
    expect(r('ABIERTA', 'ABIERTA')).toBe('TRANSICION_INVALIDA');
    expect(r('EN_REPARACION', 'EN_REPARACION')).toBe('TRANSICION_INVALIDA');
    expect(r('RESUELTA', 'RESUELTA')).toBe('TRANSICION_INVALIDA');
  });

  it('[US-30] CA6 un USUARIO no cambia el estado', async () => {
    // GIVEN
    const { db, app } = montar();
    // WHEN
    const res = await patch(app, 'u1', 'EN_REPARACION');
    // THEN
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROL_NO_AUTORIZADO');
    expect(typeof res.body.message).toBe('string');
    expect(res.body.message.length).toBeGreaterThan(0);
    expect(fila(db)?.estado).toBe('ABIERTA');
  });

  it('[US-30] CA6b el rol se evalúa antes que la transición en la función pura', () => {
    // GIVEN
    const actual = 'ABIERTA' as const;
    // WHEN
    const usuarioValida = validarCambioEstado({ rol: 'USUARIO', actual, destino: 'EN_REPARACION' });
    const gestorValida = validarCambioEstado({ rol: 'GESTOR', actual, destino: 'EN_REPARACION' });
    const usuarioInvalida = validarCambioEstado({ rol: 'USUARIO', actual, destino: 'RESUELTA' });
    const operarioValida = validarCambioEstado({ rol: 'OPERARIO', actual, destino: 'EN_REPARACION' });
    // THEN
    expect(usuarioValida).toBe('ROL_NO_AUTORIZADO');
    expect(gestorValida).toBe('ROL_NO_AUTORIZADO');
    expect(usuarioInvalida).toBe('ROL_NO_AUTORIZADO');
    expect(operarioValida).toBeNull();
  });
});
