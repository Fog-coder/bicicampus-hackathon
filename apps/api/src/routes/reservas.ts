import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { Reloj } from '../app.js';
import { calcularExpiracion, validarReserva, type CodigoErrorReserva } from '../domain/reservas.js';
import { estaBloqueado } from '../domain/usuarios.js';
import type { EstadoVehiculo, TipoVehiculo } from '../domain/estaciones.js';

const schemaCabecera = z.object({ 'x-usuario-id': z.string().min(1) });
const schemaParams = z.object({ id: z.string().min(1) });

const MENSAJES: Record<CodigoErrorReserva, string> = {
  FUERA_DE_SERVICIO: 'La reserva solo se puede hacer entre las 07:00 y las 22:00',
  VEHICULO_NO_DISPONIBLE: 'El vehículo no está disponible',
  USUARIO_BLOQUEADO: 'Tienes el usuario bloqueado por excesos de uso',
  PRESTAMO_ACTIVO: 'Ya tienes una reserva activa o un préstamo en curso',
  BATERIA_INSUFICIENTE: 'La batería del patinete es demasiado baja para reservarlo',
};

type FilaVehiculo = { id: string; tipo: TipoVehiculo; estado: EstadoVehiculo; bateria: number | null };

export function reservasRouter(db: Database.Database, now: Reloj) {
  const router = Router();

  router.post('/vehiculos/:id/reservar', (req, res) => {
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

    const vehiculo = db
      .prepare('SELECT id, tipo, estado, bateria FROM vehiculo WHERE id = ?')
      .get(vehiculoId) as FilaVehiculo | undefined;
    if (!vehiculo) return res.status(404).json({ code: 'NOT_FOUND', message: 'Vehículo no encontrado' });

    const excesos = (
      db
        .prepare(`SELECT fin FROM prestamo WHERE usuario_id = ? AND estado = 'FINALIZADO' AND excedido = 1`)
        .all(usuarioId) as { fin: string }[]
    ).map((f) => new Date(f.fin));

    const activos = db
      .prepare(
        `SELECT COUNT(*) AS n FROM (
           SELECT 1 FROM reserva WHERE usuario_id = ? AND estado = 'ACTIVA'
           UNION ALL
           SELECT 1 FROM prestamo WHERE usuario_id = ? AND estado = 'EN_CURSO'
         )`,
      )
      .get(usuarioId, usuarioId) as { n: number };

    const instante = now();
    const codigo = validarReserva({
      now: instante,
      vehiculo: { estado: vehiculo.estado, tipo: vehiculo.tipo, bateria: vehiculo.bateria },
      usuarioBloqueado: estaBloqueado(excesos, instante),
      tieneReservaOPrestamoActivo: activos.n > 0,
    });
    if (codigo) return res.status(409).json({ code: codigo, message: MENSAJES[codigo] });

    const creadaEn = instante.toISOString();
    const expiraEn = calcularExpiracion(instante).toISOString();
    const id = randomUUID();
    const reservar = db.transaction(() => {
      db.prepare(
        'INSERT INTO reserva (id, vehiculo_id, usuario_id, creada_en, expira_en, estado) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(id, vehiculoId, usuarioId, creadaEn, expiraEn, 'ACTIVA');
      db.prepare(`UPDATE vehiculo SET estado = 'RESERVADO' WHERE id = ?`).run(vehiculoId);
    });
    reservar();

    res.status(201).json({ id, vehiculoId, usuarioId, creadaEn, expiraEn, estado: 'ACTIVA' });
  });

  return router;
}
