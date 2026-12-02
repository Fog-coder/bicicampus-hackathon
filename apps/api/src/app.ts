import express from 'express';
import type Database from 'better-sqlite3';
import { errorHandler } from './errors.js';

// La base se inyecta: server.ts pasa el fichero real y los tests openDb(':memory:'). Las rutas de las historias la reciben de aquí.
export function createApp(db: Database.Database) {
  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  void db; // shortcut: aún sin rutas que la usen; quitar con la primera historia que la use
  app.use(errorHandler);
  return app;
}
