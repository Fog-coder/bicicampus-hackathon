import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed.js';
import {
  evaluarReponer,
  evaluarRetirar,
  necesitaRecarga,
  ordenarCola,
} from '../src/domain/rebalanceo.js';

type Db = ReturnType<typeof openDb>;

interface TareaRow {
  id: string;
  tipo: string;
  estacion_id: string | null;
  vehiculo_id: string | null;
  cantidad: number | null;
  prioridad: string;
  estado: string;
  asignada_a: string | null;
  creada_en: string;
  hecha_en: string | null;
}

const H0900 = '2026-12-01T09:00:00+01:00';
const U0659 = '2026-12-01T05:59:00.000Z';
const U0700 = '2026-12-01T06:00:00.000Z';
const U0900 = '2026-12-01T08:00:00.000Z';
const U0930 = '2026-12-01T08:30:00.000Z';
const U2200 = '2026-12-01T21:00:00.000Z';
const U2230 = '2026-12-01T21:30:00.000Z';

function montar(inicio: string = H0900) {
  const db = openDb(':memory:');
  seed(db);
  let ahora = new Date(inicio);
  const app = createApp(db, () => ahora);
  const reloj = (iso: string) => {
    ahora = new Date(iso);
  };
  const ejecutar = async (iso?: string) => {
    if (iso) reloj(iso);
    return request(app).post('/api/rebalanceo/ejecutar');
  };
  return { db, app, ejecutar };
}

const tareas = (db: Db): TareaRow[] =>
  db.prepare('SELECT * FROM tarea ORDER BY creada_en, id').all() as TareaRow[];
const deTipo = (db: Db, tipo: string) => tareas(db).filter((t) => t.tipo === tipo);

function st07_2(db: Db) {
  db.exec(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-053','B-054','B-055')`);
  db.exec(`UPDATE vehiculo SET estacion_id = 'ST-04' WHERE id = 'P-018'`);
}
function st07_0(db: Db) {
  db.exec(
    `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-051','B-052','B-053','B-054','B-055')`,
  );
  db.exec(`UPDATE vehiculo SET estacion_id = 'ST-04' WHERE id = 'P-018'`);
}
function st07_3(db: Db) {
  db.exec(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-054','B-055')`);
  db.exec(`UPDATE vehiculo SET estacion_id = 'ST-04' WHERE id = 'P-018'`);
}
function insertarBicis(db: Db, ids: string[]) {
  for (const id of ids) {
    db.prepare(
      `INSERT INTO vehiculo (id, tipo, estacion_id, estado, bateria) VALUES (?, 'BICI', 'ST-02', 'DISPONIBLE', NULL)`,
    ).run(id);
  }
}
function tareaT901(db: Db, estado: 'ASIGNADA' | 'HECHA') {
  db.prepare(
    `INSERT INTO tarea (id, tipo, estacion_id, vehiculo_id, cantidad, prioridad, estado, asignada_a, creada_en, hecha_en)
     VALUES ('T-901', 'REPONER', 'ST-07', NULL, 4, 'MEDIA', ?, ?, '2026-12-01T07:30:00.000Z', ?)`,
  ).run(
    estado,
    estado === 'ASIGNADA' ? 'u4' : null,
    estado === 'HECHA' ? '2026-12-01T07:45:00.000Z' : null,
  );
}
function insertarTarea(
  db: Db,
  t: {
    id: string;
    tipo: string;
    estacion: string | null;
    vehiculo: string | null;
    cantidad: number | null;
    prioridad: string;
    estado: string;
    creada: string;
    hecha?: string | null;
  },
) {
  db.prepare(
    `INSERT INTO tarea (id, tipo, estacion_id, vehiculo_id, cantidad, prioridad, estado, asignada_a, creada_en, hecha_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
  ).run(t.id, t.tipo, t.estacion, t.vehiculo, t.cantidad, t.prioridad, t.estado, t.creada, t.hecha ?? null);
}

const refRecargas = (rows: TareaRow[]) =>
  rows
    .filter((t) => t.tipo === 'RECARGAR')
    .map((t) => t.vehiculo_id)
    .sort();

describe('[US-33] Rebalanceo automático de estaciones: cola de tareas', () => {
  it('[US-33] CA14 fuera del horario no se genera nada', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    // WHEN
    const r1 = await ejecutar(U0659);
    const n1 = tareas(db).length;
    const r2 = await ejecutar(U2200);
    const n2 = tareas(db).length;
    const r3 = await ejecutar(U2230);
    const n3 = tareas(db).length;
    const r4 = await ejecutar(U0700);
    // THEN
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(200);
    expect(r4.status).toBe(200);
    expect(n1).toBe(0);
    expect(n2).toBe(0);
    expect(n3).toBe(0);
    const reponer = deTipo(db, 'REPONER');
    expect(reponer).toHaveLength(1);
    expect(reponer[0]?.estacion_id).toBe('ST-07');
    expect(reponer[0]?.estado).toBe('PENDIENTE');
  });

  it('[US-33] CA14b fuera del horario tampoco se cancela nada', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    await ejecutar(U0900);
    expect(deTipo(db, 'REPONER')).toHaveLength(1);
    expect(deTipo(db, 'REPONER')[0]?.estado).toBe('PENDIENTE');
    db.exec(
      `UPDATE vehiculo SET estado = 'DISPONIBLE', estacion_id = 'ST-07' WHERE id IN ('B-053','B-054','B-055')`,
    );
    // WHEN
    const r1 = await ejecutar(U2230);
    const trasNoche = deTipo(db, 'REPONER')[0]?.estado;
    const r2 = await ejecutar(U0930);
    // THEN
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(trasNoche).toBe('PENDIENTE');
    expect(deTipo(db, 'REPONER')[0]?.estado).toBe('CANCELADA');
  });

  it('[US-33] CA15 a las 07:00 el proceso ya se ejecuta', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    // WHEN
    const res = await ejecutar(U0700);
    // THEN
    expect(res.status).toBe(200);
    const reponer = deTipo(db, 'REPONER');
    expect(reponer).toHaveLength(1);
    expect(reponer[0]?.estacion_id).toBe('ST-07');
    expect(reponer[0]?.estado).toBe('PENDIENTE');
    expect(reponer[0]?.creada_en).toBe(U0700);
  });

  it('[US-33] CA16 una estación inactiva no genera tareas', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    // WHEN
    await ejecutar();
    const trasPrimera = tareas(db);
    db.exec(`UPDATE estacion SET activa = 1 WHERE id = 'ST-09'`);
    await ejecutar();
    // THEN
    expect(trasPrimera.filter((t) => t.estacion_id === 'ST-09')).toHaveLength(0);
    expect(trasPrimera.filter((t) => t.tipo === 'RECARGAR')).toHaveLength(3);
    const st09 = deTipo(db, 'REPONER').filter((t) => t.estacion_id === 'ST-09');
    expect(st09).toHaveLength(1);
    expect(st09[0]?.cantidad).toBe(4);
    expect(st09[0]?.prioridad).toBe('ALTA');
  });

  it('[US-33] CA1 REPONER con prioridad MEDIA', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    // WHEN
    await ejecutar();
    // THEN
    const reponer = deTipo(db, 'REPONER');
    expect(reponer).toHaveLength(1);
    const t = reponer[0];
    expect(t?.estacion_id).toBe('ST-07');
    expect(t?.estado).toBe('PENDIENTE');
    expect(t?.cantidad).toBe(4);
    expect(t?.prioridad).toBe('MEDIA');
    expect(t?.creada_en).toBe(U0900);
    expect(t?.vehiculo_id).toBeNull();
    expect(t?.asignada_a).toBeNull();
    expect(t?.hecha_en).toBeNull();
  });

  it('[US-33] CA1b cálculo puro de REPONER', () => {
    // GIVEN / WHEN
    const media = evaluarReponer(12, 2);
    const alta = evaluarReponer(12, 0);
    // THEN
    expect(media).toEqual({ cantidad: 4, prioridad: 'MEDIA' });
    expect(alta).toEqual({ cantidad: 6, prioridad: 'ALTA' });
  });

  it('[US-33] CA2 REPONER con prioridad ALTA sin reservables', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_0(db);
    // WHEN
    await ejecutar();
    // THEN
    const st07 = deTipo(db, 'REPONER').filter((t) => t.estacion_id === 'ST-07');
    expect(st07).toHaveLength(1);
    expect(st07[0]?.cantidad).toBe(6);
    expect(st07[0]?.prioridad).toBe('ALTA');
  });

  it('[US-33] CA3 exactamente el 25 % no genera REPONER', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_3(db);
    // WHEN
    const res = await ejecutar();
    // THEN
    expect(res.status).toBe(200);
    expect(deTipo(db, 'REPONER')).toHaveLength(0);
    const todas = tareas(db);
    expect(todas).toHaveLength(3);
    expect(todas.every((t) => t.tipo === 'RECARGAR')).toBe(true);
    expect(refRecargas(todas)).toEqual(['P-018', 'P-019', 'P-020']);
  });

  it('[US-33] CA3b el 25 % exacto en la función pura', () => {
    // GIVEN / WHEN
    const a = evaluarReponer(12, 3);
    const b = evaluarReponer(16, 4);
    // THEN
    expect(a).toBeNull();
    expect(b).toBeNull();
  });

  it('[US-33] CA4 la comparación del 25 % usa el valor exacto', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    db.exec(
      `UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-011','B-012','B-013','B-014','B-015','B-016','B-017','B-018')`,
    );
    // WHEN
    await ejecutar();
    // THEN
    const reponer = deTipo(db, 'REPONER');
    const st02 = reponer.filter((t) => t.estacion_id === 'ST-02');
    expect(st02).toHaveLength(1);
    expect(st02[0]?.cantidad).toBe(4);
    expect(st02[0]?.prioridad).toBe('MEDIA');
    expect(reponer.filter((t) => t.estacion_id === 'ST-07')).toHaveLength(0);
  });

  it('[US-33] CA4b el valor exacto en la función pura', () => {
    // GIVEN / WHEN
    const a = evaluarReponer(14, 3);
    const b = evaluarReponer(14, 4);
    // THEN
    expect(a).toEqual({ cantidad: 4, prioridad: 'MEDIA' });
    expect(b).toBeNull();
  });

  it('[US-33] CA5 RETIRAR con prioridad MEDIA', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    insertarBicis(db, ['B-901', 'B-902']);
    // WHEN
    await ejecutar();
    // THEN
    const retirar = deTipo(db, 'RETIRAR');
    expect(retirar).toHaveLength(1);
    expect(retirar[0]?.estacion_id).toBe('ST-02');
    expect(retirar[0]?.estado).toBe('PENDIENTE');
    expect(retirar[0]?.cantidad).toBe(3);
    expect(retirar[0]?.prioridad).toBe('MEDIA');
  });

  it('[US-33] CA6 RETIRAR con prioridad ALTA sin docks libres', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    insertarBicis(db, ['B-901', 'B-902', 'B-903']);
    // WHEN
    await ejecutar();
    // THEN
    const retirar = deTipo(db, 'RETIRAR');
    expect(retirar).toHaveLength(1);
    expect(retirar[0]?.estacion_id).toBe('ST-02');
    expect(retirar[0]?.cantidad).toBe(4);
    expect(retirar[0]?.prioridad).toBe('ALTA');
  });

  it('[US-33] CA6b cálculo puro de RETIRAR', () => {
    // GIVEN / WHEN
    const a = evaluarRetirar(14, 1);
    const b = evaluarRetirar(14, 0);
    const c = evaluarRetirar(16, 2);
    const d = evaluarRetirar(10, 1);
    // THEN
    expect(a).toEqual({ cantidad: 3, prioridad: 'MEDIA' });
    expect(b).toEqual({ cantidad: 4, prioridad: 'ALTA' });
    expect(c).toBeNull();
    expect(d).toBeNull();
  });

  it('[US-33] CA7 con docksLibres en el umbral no genera RETIRAR', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    // WHEN
    const res = await ejecutar();
    // THEN
    expect(res.status).toBe(200);
    expect(deTipo(db, 'RETIRAR')).toHaveLength(0);
    const todas = tareas(db);
    expect(todas).toHaveLength(3);
    expect(todas.every((t) => t.tipo === 'RECARGAR')).toBe(true);
  });

  it('[US-33] CA8 RECOGER por cada vehículo fuera de estación', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    db.exec(
      `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = 'Z-01' WHERE id IN ('P-017','P-018')`,
    );
    // WHEN
    await ejecutar();
    // THEN
    const recoger = deTipo(db, 'RECOGER');
    expect(recoger).toHaveLength(2);
    for (const t of recoger) {
      expect(t.estado).toBe('PENDIENTE');
      expect(t.estacion_id).toBeNull();
      expect(t.cantidad).toBeNull();
      expect(t.prioridad).toBe('BAJA');
    }
    expect(recoger.map((t) => t.vehiculo_id).sort()).toEqual(['P-017', 'P-018']);
  });

  it('[US-33] CA9 RECARGAR solo bajo el 20 %', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    // WHEN
    await ejecutar();
    // THEN
    const todas = tareas(db);
    expect(todas).toHaveLength(3);
    for (const t of todas) {
      expect(t.tipo).toBe('RECARGAR');
      expect(t.estado).toBe('PENDIENTE');
      expect(t.prioridad).toBe('BAJA');
      expect(t.cantidad).toBeNull();
    }
    const por = (v: string) => todas.find((t) => t.vehiculo_id === v);
    expect(por('P-018')?.estacion_id).toBe('ST-07');
    expect(por('P-019')?.estacion_id).toBe('ST-08');
    expect(por('P-020')?.estacion_id).toBe('ST-08');
    expect(por('P-017')).toBeUndefined();
  });

  it('[US-33] CA9b condición de batería en la función pura', () => {
    // GIVEN / WHEN
    const r = [20, 19, 0, 100].map((b) => necesitaRecarga(b));
    // THEN
    expect(r).toEqual([false, true, true, false]);
  });

  it('[US-33] CA10 RECARGAR solo para patinetes DISPONIBLES en estación', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    db.exec(`UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = 'P-019'`);
    db.exec(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = 'P-020'`);
    // WHEN
    await ejecutar();
    // THEN
    const recargar = deTipo(db, 'RECARGAR');
    expect(recargar).toHaveLength(1);
    expect(recargar[0]?.vehiculo_id).toBe('P-018');
    expect(recargar.filter((t) => t.vehiculo_id === 'P-019' || t.vehiculo_id === 'P-020')).toHaveLength(0);
  });

  it('[US-33] CA11 ejecutar dos veces no duplica tareas', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    // WHEN
    await ejecutar();
    const primera = tareas(db);
    await ejecutar();
    // THEN
    expect(primera).toHaveLength(4);
    const despues = tareas(db);
    expect(despues).toHaveLength(4);
    expect(deTipo(db, 'REPONER').filter((t) => t.estacion_id === 'ST-07')).toHaveLength(1);
    expect(refRecargas(despues)).toEqual(['P-018', 'P-019', 'P-020']);
  });

  it('[US-33] CA12 una tarea ASIGNADA también impide duplicar', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    tareaT901(db, 'ASIGNADA');
    // WHEN
    await ejecutar();
    // THEN
    const reponer = deTipo(db, 'REPONER');
    expect(reponer).toHaveLength(1);
    expect(reponer[0]).toEqual({
      id: 'T-901',
      tipo: 'REPONER',
      estacion_id: 'ST-07',
      vehiculo_id: null,
      cantidad: 4,
      prioridad: 'MEDIA',
      estado: 'ASIGNADA',
      asignada_a: 'u4',
      creada_en: '2026-12-01T07:30:00.000Z',
      hecha_en: null,
    });
    const recargar = deTipo(db, 'RECARGAR');
    expect(recargar).toHaveLength(3);
    expect(recargar.every((t) => t.estado === 'PENDIENTE')).toBe(true);
    expect(refRecargas(recargar)).toEqual(['P-018', 'P-019', 'P-020']);
  });

  it('[US-33] CA13 una tarea HECHA no impide crear otra', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    tareaT901(db, 'HECHA');
    // WHEN
    await ejecutar();
    // THEN
    const reponer = deTipo(db, 'REPONER').filter((t) => t.estacion_id === 'ST-07');
    expect(reponer).toHaveLength(2);
    const vieja = reponer.find((t) => t.id === 'T-901');
    const nueva = reponer.find((t) => t.id !== 'T-901');
    expect(vieja?.estado).toBe('HECHA');
    expect(vieja?.hecha_en).toBe('2026-12-01T07:45:00.000Z');
    expect(nueva?.estado).toBe('PENDIENTE');
    expect(nueva?.cantidad).toBe(4);
    expect(nueva?.prioridad).toBe('MEDIA');
    expect(nueva?.creada_en).toBe(U0900);
  });

  it('[US-33] CA18 la condición ya no se cumple, la PENDIENTE se cancela', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    await ejecutar(U0900);
    expect(deTipo(db, 'REPONER')[0]?.estado).toBe('PENDIENTE');
    db.exec(
      `UPDATE vehiculo SET estado = 'DISPONIBLE', estacion_id = 'ST-07' WHERE id IN ('B-053','B-054','B-055')`,
    );
    // WHEN
    await ejecutar(U0930);
    // THEN
    const reponer = deTipo(db, 'REPONER');
    expect(reponer).toHaveLength(1);
    expect(reponer[0]?.estado).toBe('CANCELADA');
    expect(reponer[0]?.hecha_en).toBeNull();
    const recargar = deTipo(db, 'RECARGAR');
    expect(recargar).toHaveLength(3);
    expect(recargar.every((t) => t.estado === 'PENDIENTE')).toBe(true);
  });

  it('[US-33] CA18b una PENDIENTE que sigue vigente no se recalcula', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    await ejecutar(U0900);
    const antes = deTipo(db, 'REPONER');
    expect(antes).toHaveLength(1);
    expect(antes[0]?.estado).toBe('PENDIENTE');
    expect(antes[0]?.cantidad).toBe(4);
    expect(antes[0]?.prioridad).toBe('MEDIA');
    db.exec(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id IN ('B-051','B-052')`);
    // WHEN
    await ejecutar(U0930);
    // THEN
    const reponer = deTipo(db, 'REPONER');
    expect(reponer).toHaveLength(1);
    expect(reponer[0]?.estado).toBe('PENDIENTE');
    expect(reponer[0]?.cantidad).toBe(4);
    expect(reponer[0]?.prioridad).toBe('MEDIA');
    expect(reponer[0]?.creada_en).toBe(U0900);
  });

  it('[US-33] CA21 las PENDIENTE de una estación inactiva se cancelan', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    st07_2(db);
    await ejecutar(U0900);
    const antes = tareas(db);
    expect(antes).toHaveLength(4);
    expect(antes.every((t) => t.estado === 'PENDIENTE')).toBe(true);
    db.exec(`UPDATE estacion SET activa = 0 WHERE id IN ('ST-07','ST-08')`);
    // WHEN
    await ejecutar(U0930);
    // THEN
    const despues = tareas(db);
    const estadoDe = (tipo: string, clave: { est?: string; veh?: string }) =>
      despues.find(
        (t) =>
          t.tipo === tipo &&
          (clave.est === undefined || t.estacion_id === clave.est) &&
          (clave.veh === undefined || t.vehiculo_id === clave.veh),
      )?.estado;
    expect(estadoDe('REPONER', { est: 'ST-07' })).toBe('CANCELADA');
    expect(estadoDe('RECARGAR', { veh: 'P-019' })).toBe('CANCELADA');
    expect(estadoDe('RECARGAR', { veh: 'P-020' })).toBe('CANCELADA');
    expect(estadoDe('RECARGAR', { veh: 'P-018' })).toBe('PENDIENTE');
    expect(despues).toHaveLength(4);
  });

  it('[US-33] CA19 las tareas ASIGNADA no se tocan', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    tareaT901(db, 'ASIGNADA');
    // WHEN
    await ejecutar(U0930);
    // THEN
    const t901 = tareas(db).find((t) => t.id === 'T-901');
    expect(t901?.estado).toBe('ASIGNADA');
    expect(t901?.asignada_a).toBe('u4');
    expect(t901?.hecha_en).toBeNull();
    const recargar = deTipo(db, 'RECARGAR');
    expect(recargar).toHaveLength(3);
    expect(recargar.every((t) => t.estado === 'PENDIENTE')).toBe(true);
  });

  it('[US-33] CA20 una RECARGAR PENDIENTE se cancela si el patinete ya tiene 20 % o más', async () => {
    // GIVEN
    const { db, ejecutar } = montar();
    await ejecutar(U0900);
    const antes = deTipo(db, 'RECARGAR');
    expect(antes).toHaveLength(3);
    expect(antes.every((t) => t.estado === 'PENDIENTE')).toBe(true);
    db.exec(`UPDATE vehiculo SET bateria = 20 WHERE id = 'P-018'`);
    // WHEN
    await ejecutar(U0930);
    // THEN
    const despues = deTipo(db, 'RECARGAR');
    const de = (v: string) => despues.find((t) => t.vehiculo_id === v)?.estado;
    expect(de('P-018')).toBe('CANCELADA');
    expect(de('P-019')).toBe('PENDIENTE');
    expect(de('P-020')).toBe('PENDIENTE');
  });

  it('[US-33] CA17 la cola se ordena por prioridad y por antigüedad', () => {
    // GIVEN
    const entrada = [
      { id: 'T-A', tipo: 'RECARGAR', vehiculoId: 'P-018', prioridad: 'BAJA' as const, creadaEn: new Date('2026-12-01T07:30:00.000Z') },
      { id: 'T-B', tipo: 'RECARGAR', vehiculoId: 'P-020', prioridad: 'BAJA' as const, creadaEn: new Date('2026-12-01T07:00:00.000Z') },
      { id: 'T-C', tipo: 'RETIRAR', estacionId: 'ST-02', prioridad: 'MEDIA' as const, creadaEn: new Date('2026-12-01T08:00:00.000Z') },
      { id: 'T-D', tipo: 'REPONER', estacionId: 'ST-07', prioridad: 'ALTA' as const, creadaEn: new Date('2026-12-01T08:00:00.000Z') },
    ];
    const ordenOriginal = entrada.map((t) => t.id);
    // WHEN
    const salida = ordenarCola(entrada);
    // THEN
    expect(salida.map((t) => t.id)).toEqual(['T-D', 'T-C', 'T-B', 'T-A']);
    expect(entrada.map((t) => t.id)).toEqual(ordenOriginal);
  });

  it('[US-33] CA17b desempate por id con la misma prioridad y antigüedad', () => {
    // GIVEN
    const creadaEn = new Date('2026-12-01T08:00:00.000Z');
    const entrada = [
      { id: 'T-E', tipo: 'RETIRAR', estacionId: 'ST-03', prioridad: 'MEDIA' as const, creadaEn },
      { id: 'T-C', tipo: 'RETIRAR', estacionId: 'ST-02', prioridad: 'MEDIA' as const, creadaEn },
    ];
    // WHEN
    const salida = ordenarCola(entrada);
    // THEN
    expect(salida.map((t) => t.id)).toEqual(['T-C', 'T-E']);
  });

  it('[US-33] CA17c la cola por la API según el rol', async () => {
    // GIVEN
    const { db, app } = montar();
    insertarTarea(db, { id: 'T-A', tipo: 'RECARGAR', estacion: null, vehiculo: 'P-018', cantidad: null, prioridad: 'BAJA', estado: 'PENDIENTE', creada: '2026-12-01T07:30:00.000Z' });
    insertarTarea(db, { id: 'T-B', tipo: 'RECARGAR', estacion: null, vehiculo: 'P-020', cantidad: null, prioridad: 'BAJA', estado: 'PENDIENTE', creada: '2026-12-01T07:00:00.000Z' });
    insertarTarea(db, { id: 'T-C', tipo: 'RETIRAR', estacion: 'ST-02', vehiculo: null, cantidad: 3, prioridad: 'MEDIA', estado: 'PENDIENTE', creada: '2026-12-01T08:00:00.000Z' });
    insertarTarea(db, { id: 'T-D', tipo: 'REPONER', estacion: 'ST-07', vehiculo: null, cantidad: 4, prioridad: 'ALTA', estado: 'PENDIENTE', creada: '2026-12-01T08:00:00.000Z' });
    insertarTarea(db, { id: 'T-F', tipo: 'RECARGAR', estacion: null, vehiculo: 'P-019', cantidad: null, prioridad: 'ALTA', estado: 'HECHA', creada: '2026-12-01T06:00:00.000Z', hecha: '2026-12-01T06:30:00.000Z' });
    // WHEN
    const operario = await request(app).get('/api/tareas').set('X-Usuario-Id', 'u4');
    const gestor = await request(app).get('/api/tareas').set('X-Usuario-Id', 'u5');
    const usuario = await request(app).get('/api/tareas').set('X-Usuario-Id', 'u1');
    // THEN
    const ids = (body: Array<{ id: string }>) => body.map((t) => t.id);
    expect(operario.status).toBe(200);
    expect(ids(operario.body)).toEqual(['T-D', 'T-C', 'T-B', 'T-A']);
    expect(gestor.status).toBe(200);
    expect(ids(gestor.body)).toEqual(['T-D', 'T-C', 'T-B', 'T-A']);
    expect(usuario.status).toBe(409);
    expect(usuario.body.code).toBe('ROL_NO_AUTORIZADO');
    expect(usuario.body.message.length).toBeGreaterThan(0);
  });
});
