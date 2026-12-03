import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import { titularReportoGrave } from '../src/domain/incidencias.js';

type Db = ReturnType<typeof openDb>;
type App = ReturnType<typeof createApp>;
type FilaPrestamo = {
  importe_cent: number | null;
  recargo_cent: number | null;
  excedido: number;
  bono_aplicado: string | null;
};

const FRENOS = { tipo: 'FRENOS', descripcion: 'Frenos sin respuesta' };
const PINCHAZO = { tipo: 'PINCHAZO', descripcion: 'Rueda delantera pinchada' };
const LUCES = { tipo: 'LUCES', descripcion: 'Luz trasera floja' };

const RELOJ_09_22 = '2026-12-01T08:22:00.000Z'; // 12 min
const RELOJ_09_56 = '2026-12-01T08:56:00.000Z'; // 46 min
const RELOJ_13_30 = '2026-12-01T12:30:00.000Z'; // 260 min
const RELOJ_PRE = '2026-12-01T08:50:00.000Z'; // 09:50 Madrid

function montar(reloj: string = '2026-12-01T09:10:00+01:00') {
  const db = openDb(':memory:');
  seed(db);
  const estado = { ahora: new Date(reloj) };
  const app = createApp(db, () => estado.ahora);
  return { db, app, reloj: estado };
}

const filaPrestamo = (db: Db, id: string) =>
  db.prepare(`SELECT importe_cent, recargo_cent, excedido, bono_aplicado FROM prestamo WHERE id = ?`).get(id) as
    | FilaPrestamo
    | undefined;

// u1 desbloquea B-006 a las 09:10, `reportante` reporta `cuerpo` y se devuelve a `relojFinal` en ST-05.
async function viajeConIncidencia(cuerpo: Record<string, unknown>, relojFinal: string, reportante = 'u1') {
  const { db, app, reloj } = montar();
  const desb = await request(app).post('/api/vehiculos/B-006/desbloquear').set('X-Usuario-Id', 'u1');
  expect(desb.status).toBe(201);
  const inc = await request(app)
    .post('/api/vehiculos/B-006/incidencias')
    .set('X-Usuario-Id', reportante)
    .send(cuerpo);
  expect(inc.status).toBe(201);
  reloj.ahora = new Date(relojFinal);
  const prestamoId = desb.body.id as string;
  const res = await request(app)
    .post(`/api/prestamos/${prestamoId}/devolver`)
    .set('X-Usuario-Id', 'u1')
    .send({ estacionId: 'ST-05' });
  return { db, res, prestamoId };
}

// Fila PRE-T1 EN_CURSO del design.md (filas a mano, como e3-us-21).
function PRE(db: Db, usuarioId: string, vehiculoId: string, inicio: string) {
  db.prepare(
    `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido, importe_cent, recargo_cent, bono_aplicado) VALUES ('PRE-T1', 'BC-T001', ?, ?, 'ST-01', NULL, ?, NULL, NULL, 'EN_CURSO', 0, NULL, NULL, NULL)`,
  ).run(vehiculoId, usuarioId, inicio);
  db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculoId);
}

// Fila INC-T1 del design.md.
function INC(
  db: Db,
  usuarioId: string,
  vehiculoId: string,
  tipo: string,
  gravedad: 'GRAVE' | 'LEVE',
  descripcion: string,
  estado: 'ABIERTA' | 'RESUELTA',
  creadaEn: string,
  resueltaEn: string | null = null,
) {
  db.prepare(
    `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en) VALUES ('INC-T1', ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn, resueltaEn);
}

// CA2b: PRE-T1 de u1 sobre B-001 (46 min) con INC-T1 de u1 según variante; devuelve en ST-05.
async function variante2b(vehiculoInc: string, estado: 'ABIERTA' | 'RESUELTA', creadaEn: string, resueltaEn: string | null) {
  const { db, app } = montar(RELOJ_PRE);
  PRE(db, 'u1', 'B-001', '2026-12-01T08:04:00.000Z');
  INC(db, 'u1', vehiculoInc, 'FRENOS', 'GRAVE', 'Frenos sin respuesta', estado, creadaEn, resueltaEn);
  const res = await request(app)
    .post('/api/prestamos/PRE-T1/devolver')
    .set('X-Usuario-Id', 'u1')
    .send({ estacionId: 'ST-05' });
  return { db, res };
}

// CA2c: PRE-T1 de u2 sobre P-001 (10 min, PLUS) con INC-T1 de u2; devuelve en zona Z-01.
async function variante2c(tipo: string, gravedad: 'GRAVE' | 'LEVE') {
  const { db, app } = montar(RELOJ_PRE);
  PRE(db, 'u2', 'P-001', '2026-12-01T08:40:00.000Z');
  INC(db, 'u2', 'P-001', tipo, gravedad, 'Frenos sin respuesta', 'ABIERTA', '2026-12-01T08:41:00.000Z');
  const res = await request(app as App)
    .post('/api/prestamos/PRE-T1/devolver')
    .set('X-Usuario-Id', 'u2')
    .send({ zonaId: 'Z-01' });
  return { db, res };
}

describe('[US-28] Sin cobro si el titular reporta una avería grave durante el préstamo', () => {
  it('[US-28] CA1 titular reporta grave durante el préstamo, no se cobra', async () => {
    // GIVEN / WHEN
    const { db, res, prestamoId } = await viajeConIncidencia(FRENOS, RELOJ_09_22);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(12);
    expect(res.body.importeCent).toBe(0);
    expect(res.body.recargoCent).toBe(0);
    expect(res.body.bonoAplicado).toBeNull();
    expect(res.body.excedido).toBe(false);
    const fila = filaPrestamo(db, prestamoId);
    expect(fila?.importe_cent).toBe(0);
    expect(fila?.recargo_cent).toBe(0);
    // THEN (control: BD nueva, 46 minutos)
    const control = await viajeConIncidencia(FRENOS, RELOJ_09_56);
    expect(control.res.status).toBe(200);
    expect(control.res.body.minutos).toBe(46);
    expect(control.res.body.importeCent).toBe(0);
  });

  it('[US-28] CA1b titular que reporta grave en la función pura', () => {
    // GIVEN
    const prestamo = { usuarioId: 'u1', vehiculoId: 'B-006', inicio: new Date('2026-12-01T08:10:00.000Z') };
    const base = {
      vehiculoId: 'B-006',
      usuarioId: 'u1',
      gravedad: 'GRAVE' as 'GRAVE' | 'LEVE',
      creadaEn: new Date('2026-12-01T08:10:00.000Z'),
    };
    // WHEN
    const resultados = [
      titularReportoGrave([], prestamo),
      titularReportoGrave([base], prestamo),
      titularReportoGrave([{ ...base, creadaEn: new Date('2026-12-01T08:09:59.999Z') }], prestamo),
      titularReportoGrave([{ ...base, creadaEn: new Date('2026-12-01T08:22:00.000Z') }], prestamo),
      titularReportoGrave([{ ...base, usuarioId: 'u2' }], prestamo),
      titularReportoGrave([{ ...base, gravedad: 'LEVE' }], prestamo),
      titularReportoGrave([{ ...base, vehiculoId: 'B-007' }], prestamo),
      titularReportoGrave(
        [
          { ...base, gravedad: 'LEVE', creadaEn: new Date('2026-12-01T08:15:00.000Z') },
          { ...base, gravedad: 'GRAVE', creadaEn: new Date('2026-12-01T08:20:00.000Z') },
        ],
        prestamo,
      ),
    ];
    // THEN
    expect(resultados[0]).toBe(false);
    expect(resultados[1]).toBe(true);
    expect(resultados[2]).toBe(false);
    expect(resultados[3]).toBe(true);
    expect(resultados[4]).toBe(false);
    expect(resultados[5]).toBe(false);
    expect(resultados[6]).toBe(false);
    expect(resultados[7]).toBe(true);
  });

  it('[US-28] CA2 sin cobro aunque el viaje tuviera importe', async () => {
    // GIVEN / WHEN
    const { db, res, prestamoId } = await viajeConIncidencia(PINCHAZO, RELOJ_09_56);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(46);
    expect(res.body.importeCent).toBe(0);
    expect(res.body.recargoCent).toBe(0);
    const fila = filaPrestamo(db, prestamoId);
    expect(fila?.importe_cent).toBe(0);
    expect(fila?.recargo_cent).toBe(0);
  });

  it('[US-28] CA2b qué cuenta como "el titular reporta" (instante, vehículo y estado)', async () => {
    // GIVEN / WHEN
    const a = await variante2b('B-001', 'ABIERTA', '2026-12-01T08:03:59.999Z', null);
    const b = await variante2b('B-001', 'ABIERTA', '2026-12-01T08:04:00.000Z', null);
    const c = await variante2b('B-002', 'ABIERTA', '2026-12-01T08:30:00.000Z', null);
    const d = await variante2b('B-001', 'RESUELTA', '2026-12-01T08:30:00.000Z', '2026-12-01T08:40:00.000Z');
    // THEN
    for (const v of [a, b, c, d]) {
      expect(v.res.status).toBe(200);
      expect(v.res.body.minutos).toBe(46);
    }
    expect(a.res.body.importeCent).toBe(100);
    expect(b.res.body.importeCent).toBe(0);
    expect(b.res.body.recargoCent).toBe(0);
    expect(c.res.body.importeCent).toBe(100);
    expect(d.res.body.importeCent).toBe(0);
    expect(d.res.body.recargoCent).toBe(0);
  });

  it('[US-28] CA2c el bono vigente se registra y la devolución en zona también queda sin cargo', async () => {
    // GIVEN / WHEN
    const { db, res } = await variante2c('FRENOS', 'GRAVE');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(10);
    expect(res.body.estacionDestinoId).toBeNull();
    expect(res.body.importeCent).toBe(0);
    expect(res.body.recargoCent).toBe(0);
    expect(res.body.bonoAplicado).toBe('PLUS');
    const fila = filaPrestamo(db, 'PRE-T1');
    expect(fila?.importe_cent).toBe(0);
    expect(fila?.recargo_cent).toBe(0);
    expect(fila?.bono_aplicado).toBe('PLUS');
    // THEN (control: BD nueva con LUCES / LEVE)
    const control = await variante2c('LUCES', 'LEVE');
    expect(control.res.status).toBe(200);
    expect(control.res.body.importeCent).toBe(100);
    expect(control.res.body.bonoAplicado).toBe('PLUS');
  });

  it('[US-28] CA3 sin recargo aunque el viaje exceda las 4 horas', async () => {
    // GIVEN / WHEN
    const { db, res, prestamoId } = await viajeConIncidencia(FRENOS, RELOJ_13_30);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(260);
    expect(res.body.excedido).toBe(true);
    expect(res.body.importeCent).toBe(0);
    expect(res.body.recargoCent).toBe(0);
    const fila = filaPrestamo(db, prestamoId);
    expect(fila?.excedido).toBe(1);
    expect(fila?.importe_cent).toBe(0);
    expect(fila?.recargo_cent).toBe(0);
  });

  it('[US-28] CA4 una incidencia leve del titular no anula el cobro', async () => {
    // GIVEN / WHEN
    const { res } = await viajeConIncidencia(LUCES, RELOJ_09_56);
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(46);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.recargoCent).toBe(0);
    // THEN (control: BD nueva con FRENOS)
    const control = await viajeConIncidencia(FRENOS, RELOJ_09_56);
    expect(control.res.status).toBe(200);
    expect(control.res.body.importeCent).toBe(0);
  });

  it('[US-28] CA5 una grave reportada por otra persona no anula el cobro', async () => {
    // GIVEN / WHEN
    const { res } = await viajeConIncidencia(FRENOS, RELOJ_09_56, 'u2');
    // THEN
    expect(res.status).toBe(200);
    expect(res.body.minutos).toBe(46);
    expect(res.body.importeCent).toBe(100);
    expect(res.body.recargoCent).toBe(0);
    // THEN (control: BD nueva con la incidencia de u1)
    const control = await viajeConIncidencia(FRENOS, RELOJ_09_56, 'u1');
    expect(control.res.status).toBe(200);
    expect(control.res.body.importeCent).toBe(0);
  });
});
