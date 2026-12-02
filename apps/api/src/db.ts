import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultFile = fileURLToPath(new URL('../data/bicicampus.db', import.meta.url));
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

// shortcut: sin migraciones, el schema se reaplica en cada arranque; usar CREATE ... IF NOT EXISTS.
export function openDb(file = defaultFile) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  db.exec(schema);
  return db;
}
