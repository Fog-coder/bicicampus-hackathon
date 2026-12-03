import express from 'express';
import type Database from 'better-sqlite3';
import { errorHandler } from './errors.js';
import { estacionesRouter } from './routes/estaciones.js';
import { vehiculosRouter } from './routes/vehiculos.js';
import { reservasRouter } from './routes/reservas.js';
import { prestamosRouter } from './routes/prestamos.js';
import { mantenimientoRouter } from './routes/mantenimiento.js';
import { zonasRouter } from './routes/zonas.js';
import { incidenciasRouter } from './routes/incidencias.js';

export type Reloj = () => Date;

// La base y el reloj se inyectan: server.ts pasa el fichero real y la hora real;
// los tests pasan openDb(':memory:') y un reloj fijo, p. ej. () => new Date('2026-12-01T09:10:00+01:00').
// Cada historia monta su router aquí con app.use('/api', xRouter(db, now)).
export function createApp(db: Database.Database, now: Reloj = () => new Date()) {
  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api', estacionesRouter(db));
  app.use('/api', vehiculosRouter(db));
  app.use('/api', reservasRouter(db, now));
  app.use('/api', prestamosRouter(db, now));
  app.use('/api', mantenimientoRouter(db, now));
  app.use('/api', zonasRouter(db));
  app.use('/api', incidenciasRouter(db, now));
  app.use(errorHandler);
  return app;
}
