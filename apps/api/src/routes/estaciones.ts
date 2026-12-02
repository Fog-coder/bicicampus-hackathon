import { Router } from 'express';
import type Database from 'better-sqlite3';
import { z } from 'zod';
import { calcularDisponibilidad, type EstadoVehiculo, type TipoVehiculo } from '../domain/estaciones.js';

type FilaEstacion = { id: string; nombre: string; capacidad: number };
type FilaVehiculo = {
  id: string;
  tipo: TipoVehiculo;
  estacionId: string;
  estado: EstadoVehiculo;
  bateria: number | null;
};

export function estacionesRouter(db: Database.Database) {
  const router = Router();
  const schemaId = z.object({ id: z.string().min(1) });
  router.get('/estaciones', (_req, res) => {
    const estaciones = db
      .prepare('SELECT id, nombre, capacidad FROM estacion WHERE activa = 1')
      .all() as FilaEstacion[];
    const vehiculos = db.prepare('SELECT tipo, estado FROM vehiculo WHERE estacion_id = ?');
    const lista = estaciones
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }))
      .map((e) => {
        const filas = vehiculos.all(e.id) as { tipo: TipoVehiculo; estado: EstadoVehiculo }[];
        return { id: e.id, nombre: e.nombre, capacidad: e.capacidad, ...calcularDisponibilidad(e.capacidad, filas) };
      });
    res.json(lista);
  });
  router.get('/estaciones/:id', (req, res) => {
    const p = schemaId.safeParse(req.params);
    if (!p.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: p.error.message });
    // Inactiva e inexistente dan lo mismo: la spec solo pide 404, sin cuerpo de error.
    const e = db
      .prepare('SELECT id, nombre, capacidad FROM estacion WHERE id = ? AND activa = 1')
      .get(p.data.id) as FilaEstacion | undefined;
    if (!e) return res.sendStatus(404);
    const vehiculos = db
      .prepare('SELECT id, tipo, estacion_id AS estacionId, estado, bateria FROM vehiculo WHERE estacion_id = ? ORDER BY id')
      .all(e.id) as FilaVehiculo[];
    res.json({ id: e.id, nombre: e.nombre, capacidad: e.capacidad, ...calcularDisponibilidad(e.capacidad, vehiculos), vehiculos });
  });
  return router;
}
