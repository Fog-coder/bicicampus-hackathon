import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { Reloj } from '../app.js';
import type { EstadoVehiculo, TipoVehiculo } from '../domain/estaciones.js';
import {
  efectoIncidencia,
  gravedadDeTipo,
  ordenarCola,
  puedeVerCola,
  validarReporte,
  type CodigoErrorReporte,
  type EstadoIncidencia,
  type GravedadIncidencia,
  type TipoIncidencia,
} from '../domain/incidencias.js';

const schemaCabecera = z.object({ 'x-usuario-id': z.string().min(1) });
const schemaEstado = z.object({ estado: z.enum(['ABIERTA', 'EN_REPARACION', 'RESUELTA']) });
const schemaParams = z.object({ id: z.string().min(1) });
const schemaTipo = z.object({
  tipo: z.enum(['FRENOS', 'PINCHAZO', 'BATERIA', 'LUCES', 'CADENA', 'OTRO']),
});
// R1: cualquier fallo de descripción (ausente, no texto, <5, >200) es DESCRIPCION_INVALIDA. Sin trim.
const schemaDescripcion = z.object({ descripcion: z.string().min(5).max(200) });

const MENSAJES: Record<CodigoErrorReporte, string> = {
  DESCRIPCION_INVALIDA: 'La descripción debe tener entre 5 y 200 caracteres',
  TIPO_NO_APLICABLE: 'La batería solo se puede reportar en patinetes',
  INCIDENCIA_DUPLICADA: 'Ya tienes una incidencia sin resolver de este tipo en este vehículo',
  LIMITE_INCIDENCIAS: 'Has alcanzado el máximo de 5 incidencias por día',
};

type FilaVehiculo = { id: string; tipo: TipoVehiculo; estado: EstadoVehiculo };
type FilaIncidencia = { vehiculo_id: string; tipo: TipoIncidencia; estado: EstadoIncidencia; creada_en: string };
type FilaCola = {
  id: string;
  vehiculo_id: string;
  usuario_id: string;
  tipo: TipoIncidencia;
  gravedad: GravedadIncidencia;
  descripcion: string;
  estado: EstadoIncidencia;
  creada_en: string;
  resuelta_en: string | null;
};

export function incidenciasRouter(db: Database.Database, now: Reloj) {
  const router = Router();

  // US-29: cola del operario, filtrada por estado y ordenada por gravedad y antigüedad (R10).
  router.get('/incidencias', (req, res) => {
    const cabecera = schemaCabecera.safeParse(req.headers);
    if (!cabecera.success) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Falta la cabecera X-Usuario-Id' });
    }
    const usuario = db.prepare('SELECT rol FROM usuario WHERE id = ?').get(cabecera.data['x-usuario-id']) as
      | { rol: 'USUARIO' | 'OPERARIO' | 'GESTOR' }
      | undefined;
    if (!usuario) return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Usuario desconocido' });
    if (!puedeVerCola(usuario.rol)) {
      return res.status(409).json({ code: 'ROL_NO_AUTORIZADO', message: 'Solo el operario puede ver la cola de incidencias' });
    }

    const estado = schemaEstado.safeParse(req.query);
    if (!estado.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: estado.error.message });

    const filas = db
      .prepare(
        `SELECT id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en
         FROM incidencia WHERE estado = ?`,
      )
      .all(estado.data.estado) as FilaCola[];
    const incidencias = filas.map((f) => ({
      id: f.id,
      vehiculoId: f.vehiculo_id,
      usuarioId: f.usuario_id,
      tipo: f.tipo,
      gravedad: f.gravedad,
      descripcion: f.descripcion,
      estado: f.estado,
      creadaEn: new Date(f.creada_en),
      resueltaEn: f.resuelta_en,
    }));
    res.json(ordenarCola(incidencias).map((i) => ({ ...i, creadaEn: i.creadaEn.toISOString() })));
  });

  router.post('/vehiculos/:id/incidencias', (req, res) => {
    const cabecera = schemaCabecera.safeParse(req.headers);
    if (!cabecera.success) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Falta la cabecera X-Usuario-Id' });
    }
    const params = schemaParams.safeParse(req.params);
    if (!params.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: params.error.message });

    const usuarioId = cabecera.data['x-usuario-id'];
    const vehiculoId = params.data.id;

    const usuario = db.prepare('SELECT id FROM usuario WHERE id = ?').get(usuarioId);
    if (!usuario) return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Usuario desconocido' });

    const vehiculo = db.prepare('SELECT id, tipo, estado FROM vehiculo WHERE id = ?').get(vehiculoId) as
      | FilaVehiculo
      | undefined;
    if (!vehiculo) return res.status(404).json({ code: 'NOT_FOUND', message: 'Vehículo no encontrado' });

    const tipo = schemaTipo.safeParse(req.body);
    if (!tipo.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: tipo.error.message });

    const desc = schemaDescripcion.safeParse(req.body);
    if (!desc.success) {
      return res.status(422).json({ code: 'DESCRIPCION_INVALIDA', message: MENSAJES.DESCRIPCION_INVALIDA });
    }

    const propias = (
      db
        .prepare('SELECT vehiculo_id, tipo, estado, creada_en FROM incidencia WHERE usuario_id = ?')
        .all(usuarioId) as FilaIncidencia[]
    ).map((f) => ({
      vehiculoId: f.vehiculo_id,
      tipo: f.tipo,
      estado: f.estado,
      creadaEn: new Date(f.creada_en),
    }));

    const instante = now();
    const codigo = validarReporte({
      now: instante,
      tipo: tipo.data.tipo,
      descripcion: desc.data.descripcion,
      vehiculo,
      propias,
    });
    if (codigo) {
      const status = codigo === 'TIPO_NO_APLICABLE' ? 422 : 409;
      return res.status(status).json({ code: codigo, message: MENSAJES[codigo] });
    }

    const id = randomUUID();
    const gravedad = gravedadDeTipo(tipo.data.tipo);
    const creadaEn = instante.toISOString();
    const efecto = efectoIncidencia(gravedad, vehiculo.estado);
    const reportar = db.transaction(() => {
      db.prepare(
        `INSERT INTO incidencia (id, vehiculo_id, usuario_id, tipo, gravedad, descripcion, estado, creada_en, resuelta_en)
         VALUES (?, ?, ?, ?, ?, ?, 'ABIERTA', ?, NULL)`,
      ).run(id, vehiculoId, usuarioId, tipo.data.tipo, gravedad, desc.data.descripcion, creadaEn);
      db.prepare('UPDATE vehiculo SET estado = ? WHERE id = ?').run(efecto.estado, vehiculoId);
      if (efecto.anulaReserva) {
        db.prepare(`UPDATE reserva SET estado = 'CADUCADA' WHERE vehiculo_id = ? AND estado = 'ACTIVA'`).run(vehiculoId);
      }
    });
    reportar();

    res.status(201).json({
      id,
      vehiculoId,
      usuarioId,
      tipo: tipo.data.tipo,
      gravedad,
      descripcion: desc.data.descripcion,
      estado: 'ABIERTA',
      creadaEn,
      resueltaEn: null,
    });
  });

  return router;
}
