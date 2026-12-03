import type Database from 'better-sqlite3';
import { pathToFileURL } from 'node:url';
import { openDb } from './db.js';

// Datos semilla de E1 (docs/epicas/E1.md). Idempotente: INSERT OR IGNORE.
// Las bicis y patinetes se numeran de forma consecutiva por estación (B-001…, P-001…).
const ESTACIONES: [id: string, nombre: string, capacidad: number, bicis: number, patinetes: number, activa: 0 | 1][] = [
  ['ST-01', 'Ágora', 16, 10, 4, 1],
  ['ST-02', 'Biblioteca General', 14, 8, 3, 1],
  ['ST-03', 'ETSINF', 14, 9, 3, 1],
  ['ST-04', 'ETSID', 12, 7, 2, 1],
  ['ST-05', 'ETSA', 12, 6, 2, 1],
  ['ST-06', 'Área Deportiva', 16, 10, 3, 1],
  ['ST-07', 'CPI', 12, 5, 1, 1],
  ['ST-08', 'Acceso Camino de Vera', 16, 5, 2, 1],
  ['ST-09', 'Cubos (en obras)', 8, 0, 0, 0],
];
// Batería de P-001…P-016: 100 − 4 × (n − 1); P-017…P-020 tienen valores fijos.
const BATERIA_FIJA = [20, 19, 10, 5];
// Usuarios de demo (E0).
const USUARIOS: [id: string, nombre: string, rol: 'USUARIO' | 'OPERARIO' | 'GESTOR'][] = [
  ['u1', 'Laia Ferrer', 'USUARIO'],
  ['u2', 'Marc Soler', 'USUARIO'],
  ['u3', 'Nerea Climent', 'USUARIO'],
  ['u4', 'Pau Gisbert', 'OPERARIO'],
  ['u5', 'Joan Martí', 'GESTOR'],
];
// Bonos de demo (US-20): BON-01 u2 PLUS; BON-02 u3 BASICO caducado el 30-nov. u1 no tiene bono.
const BONOS: [id: string, usuarioId: string, tipo: 'BASICO' | 'PLUS', desde: string, hasta: string][] = [
  ['BON-01', 'u2', 'PLUS', '2026-11-15', '2026-12-14'],
  ['BON-02', 'u3', 'BASICO', '2026-11-01', '2026-11-30'],
];
// Zonas de CR1 (US-12).
const ZONAS: [id: string, nombre: string, tipo: 'LIBRE' | 'PROHIBIDA'][] = [
  ['Z-01', 'Explanada del Ágora', 'LIBRE'],
  ['Z-02', 'Paseo peatonal del Rectorado', 'PROHIBIDA'],
  ['Z-03', 'Aparcamiento ETSID', 'LIBRE'],
];

// Incidencia semilla de E4 (US-26): dato de CA10 y de US-29 a US-32.
const INCIDENCIAS: [id: string, vehiculoId: string, usuarioId: string, tipo: string, gravedad: string, descripcion: string, estado: string, creadaEn: string][] = [
  ['INC-01', 'B-060', 'u2', 'FRENOS', 'GRAVE', 'Freno trasero sin respuesta', 'ABIERTA', '2026-11-29T09:00:00.000Z'],
];

export function seed(db: Database.Database) {
  const insIncidencia = db.prepare(
    'INSERT OR IGNORE INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)',
  );
  const insEstacion = db.prepare('INSERT OR IGNORE INTO estacion (id, nombre, capacidad, activa) VALUES (?, ?, ?, ?)');
  const insVehiculo = db.prepare(
    'INSERT OR IGNORE INTO vehiculo (id, tipo, estacion_id, estado, bateria) VALUES (?, ?, ?, ?, ?)',
  );
  const insUsuario = db.prepare('INSERT OR IGNORE INTO usuario (id, nombre, rol) VALUES (?, ?, ?)');
  const insZona = db.prepare('INSERT OR IGNORE INTO zona (id, nombre, tipo) VALUES (?, ?, ?)');
  const insBono = db.prepare(
    'INSERT OR IGNORE INTO bono (id, usuario_id, tipo, desde, hasta) VALUES (?, ?, ?, ?, ?)',
  );
  const cargar = db.transaction(() => {
    for (const [id, nombre, rol] of USUARIOS) insUsuario.run(id, nombre, rol);
    for (const [id, nombre, tipo] of ZONAS) insZona.run(id, nombre, tipo);
    for (const [id, usuarioId, tipo, desde, hasta] of BONOS) insBono.run(id, usuarioId, tipo, desde, hasta);
    let nBici = 0;
    let nPatinete = 0;
    for (const [id, nombre, capacidad, bicis, patinetes, activa] of ESTACIONES) {
      insEstacion.run(id, nombre, capacidad, activa);
      for (let i = 0; i < bicis; i++) {
        nBici++;
        const bid = `B-${String(nBici).padStart(3, '0')}`;
        insVehiculo.run(bid, 'BICI', id, bid === 'B-060' ? 'AVERIADO' : 'DISPONIBLE', null);
      }
      for (let i = 0; i < patinetes; i++) {
        nPatinete++;
        const pid = `P-${String(nPatinete).padStart(3, '0')}`;
        const bateria = nPatinete <= 16 ? 100 - 4 * (nPatinete - 1) : BATERIA_FIJA[nPatinete - 17];
        insVehiculo.run(pid, 'PATINETE', id, 'DISPONIBLE', bateria);
      }
    }
    // Después de los vehículos y usuarios: claves foráneas.
    for (const [id, vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn] of INCIDENCIAS) {
      insIncidencia.run(id, vehiculoId, usuarioId, tipo, gravedad, descripcion, estado, creadaEn);
    }
  });
  cargar();
}

// `npm run seed` carga los datos en el fichero real.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed(openDb());
  console.log('seed: datos cargados');
}
