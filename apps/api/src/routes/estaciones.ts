import { Router } from 'express';
import type Database from 'better-sqlite3';
import { calcularDisponibilidad, type EstadoVehiculo, type TipoVehiculo } from '../domain/estaciones.js';

type FilaEstacion = { id: string; nombre: string; capacidad: number };

export function estacionesRouter(db: Database.Database) {
  const router = Router();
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
  return router;
}
