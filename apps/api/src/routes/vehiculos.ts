import { Router } from 'express';
import type Database from 'better-sqlite3';
import { z } from 'zod';
import { evaluarReserva, filtrarVehiculos, type Vehiculo } from '../domain/vehiculos.js';

const schemaQuery = z.object({
  tipo: z.enum(['BICI', 'PATINETE']).optional(),
  estacionId: z.string().min(1).optional(),
  estado: z.enum(['DISPONIBLE', 'RESERVADO', 'EN_USO', 'AVERIADO', 'FUERA_DE_ESTACION']).optional(),
  soloDisponibles: z.enum(['true', 'false']).transform((s) => s === 'true').optional(),
  bateriaMin: z
    .string()
    .regex(/^\d+$/)
    .refine((s) => Number(s) <= 100)
    .transform(Number)
    .optional(),
});

export function vehiculosRouter(db: Database.Database) {
  const router = Router();
  router.get('/vehiculos', (req, res) => {
    const p = schemaQuery.safeParse(req.query);
    if (!p.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: p.error.message });
    // LEFT JOIN: los FUERA_DE_ESTACION (estacion_id NULL) entran; las estaciones inactivas no.
    const vehiculos = db
      .prepare(
        `SELECT v.id, v.tipo, v.estacion_id AS estacionId, v.estado, v.bateria, v.zona_id AS zonaId
         FROM vehiculo v LEFT JOIN estacion e ON e.id = v.estacion_id
         WHERE v.estacion_id IS NULL OR e.activa = 1`,
      )
      .all() as Vehiculo[];
    // Bicis (bateria null) no tienen batería: reservables, sin marca.
    const anotados = filtrarVehiculos(vehiculos, p.data).map((v) => ({
      ...v,
      ...evaluarReserva(v.bateria, v.estado),
    }));
    res.json(anotados);
  });
  return router;
}
