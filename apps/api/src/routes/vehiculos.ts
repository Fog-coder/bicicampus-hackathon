import { Router } from 'express';
import type Database from 'better-sqlite3';
import { z } from 'zod';
import { evaluarReserva, filtrarVehiculos, type Vehiculo } from '../domain/vehiculos.js';
import { validarRecogida, type CodigoErrorRecogida } from '../domain/recogida.js';
import type { EstadoVehiculo, TipoVehiculo } from '../domain/estaciones.js';

const schemaCabecera = z.object({ 'x-usuario-id': z.string().min(1) });
const schemaRecoger = z.object({ estacionId: z.string().min(1) });

const MENSAJES_RECOGIDA: Record<CodigoErrorRecogida, string> = {
  ROL_NO_AUTORIZADO: 'Solo el operario puede recoger vehículos',
  VEHICULO_NO_DISPONIBLE: 'El vehículo no está fuera de estación',
  ESTACION_NO_OPERATIVA: 'La estación de destino no existe o no está operativa',
  ESTACION_LLENA: 'La estación de destino no tiene docks libres',
};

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

  router.post('/vehiculos/:id/recoger', (req, res) => {
    const cabecera = schemaCabecera.safeParse(req.headers);
    if (!cabecera.success) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Falta la cabecera X-Usuario-Id' });
    }
    const cuerpo = schemaRecoger.safeParse(req.body);
    if (!cuerpo.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: cuerpo.error.message });

    const usuario = db
      .prepare('SELECT rol FROM usuario WHERE id = ?')
      .get(cabecera.data['x-usuario-id']) as { rol: 'USUARIO' | 'OPERARIO' | 'GESTOR' } | undefined;
    if (!usuario) return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Usuario desconocido' });
    // Rol antes que el 404 del vehículo (design: rol → vehículo).
    if (usuario.rol !== 'OPERARIO') {
      return res.status(409).json({ code: 'ROL_NO_AUTORIZADO', message: MENSAJES_RECOGIDA.ROL_NO_AUTORIZADO });
    }

    const vehiculo = db
      .prepare('SELECT id, tipo, estado, bateria FROM vehiculo WHERE id = ?')
      .get(req.params.id) as { id: string; tipo: TipoVehiculo; estado: EstadoVehiculo; bateria: number | null } | undefined;
    if (!vehiculo) return res.status(404).json({ code: 'NOT_FOUND', message: 'Vehículo no encontrado' });

    const estacionId = cuerpo.data.estacionId;
    const estacion = db.prepare('SELECT capacidad, activa FROM estacion WHERE id = ?').get(estacionId) as
      | { capacidad: number; activa: number }
      | undefined;
    const presentes = (
      db
        .prepare(
          `SELECT COUNT(*) AS n FROM vehiculo
           WHERE estacion_id = ? AND estado IN ('DISPONIBLE','RESERVADO','AVERIADO')`,
        )
        .get(estacionId) as { n: number }
    ).n;

    const motivo = validarRecogida({
      rol: usuario.rol,
      estadoVehiculo: vehiculo.estado,
      estacion: estacion ? { activa: estacion.activa === 1 } : null,
      docksLibres: estacion ? estacion.capacidad - presentes : 0,
    });
    if (motivo) return res.status(409).json({ code: motivo, message: MENSAJES_RECOGIDA[motivo] });

    db.prepare(`UPDATE vehiculo SET estado = 'DISPONIBLE', estacion_id = ?, zona_id = NULL WHERE id = ?`).run(
      estacionId,
      vehiculo.id,
    );

    res.json({
      id: vehiculo.id,
      tipo: vehiculo.tipo,
      estacionId,
      estado: 'DISPONIBLE',
      bateria: vehiculo.bateria,
      zonaId: null,
    });
  });

  return router;
}
