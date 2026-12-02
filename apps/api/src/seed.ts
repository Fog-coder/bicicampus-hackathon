import type Database from 'better-sqlite3';
import { pathToFileURL } from 'node:url';
import { openDb } from './db.js';

// Datos semilla de las épicas (usuarios de E0, estaciones y flota de E1…). Los tests la llaman sobre openDb(':memory:').
// Cada historia que añade datos semilla los añade aquí, de forma idempotente (INSERT OR IGNORE).
export function seed(db: Database.Database) {
  void db; // shortcut: aún sin datos; quitar con la primera historia que los añada
}

// `npm run seed` carga los datos en el fichero real.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed(openDb());
  console.log('seed: datos cargados');
}
