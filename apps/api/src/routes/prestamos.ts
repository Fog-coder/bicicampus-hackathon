import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { Reloj } from '../app.js';
import {
  bateriaTrasDevolucion,
  calcularMinutos,
  contarDevolucionesLibres,
  generarCodigoPrestamo,
  superaLimite,
  validarDesbloqueo,
  validarDevolucion,
  validarDevolucionLibre,
  type CodigoErrorDesbloqueo,
  type CodigoErrorDevolucion,
  type CodigoErrorDevolucionLibre,
} from '../domain/prestamos.js';
import {
  aplicarTope,
  bonoVigente,
  calcularImporte,
  recargoDevolucionLibre,
  calcularRecargo,
  totalPagadoDia,
  type TipoBono,
} from '../domain/tarifas.js';
import {
  estadoAlDevolver,
  titularReportoGrave,
  type EstadoIncidencia,
  type GravedadIncidencia,
} from '../domain/incidencias.js';
import { estaBloqueado } from '../domain/usuarios.js';
import type { EstadoVehiculo, TipoVehiculo } from '../domain/estaciones.js';

const schemaCabecera = z.object({ 'x-usuario-id': z.string().min(1) });
const schemaParams = z.object({ id: z.string().min(1) });
// Exactamente uno de los dos: estación o zona libre.
const schemaDevolver = z.union([
  z.object({ estacionId: z.string().min(1) }).strict(),
  z.object({ zonaId: z.string().min(1) }).strict(),
]);

const MENSAJES_DEVOLUCION: Record<CodigoErrorDevolucion | CodigoErrorDevolucionLibre, string> = {
  NO_ES_TITULAR: 'Solo el usuario que retiró el vehículo puede devolverlo',
  ESTACION_NO_OPERATIVA: 'La estación de devolución no existe o no está operativa',
  ESTACION_LLENA: 'La estación de devolución no tiene docks libres',
  DEVOLUCION_LIBRE_NO_PERMITIDA: 'Solo los patinetes se pueden devolver en una zona libre',
  ZONA_PROHIBIDA: 'La zona indicada está prohibida para devolver vehículos',
  DEVOLUCION_LIBRE_BLOQUEADA: 'Has alcanzado el máximo de 3 devoluciones en zona libre en 7 días',
};

const MENSAJES: Record<CodigoErrorDesbloqueo, string> = {
  FUERA_DE_SERVICIO: 'El desbloqueo solo se puede hacer entre las 07:00 y las 22:00',
  VEHICULO_NO_DISPONIBLE: 'El vehículo no está disponible para desbloquear',
  USUARIO_BLOQUEADO: 'Tienes el usuario bloqueado por excesos de uso',
  PRESTAMO_ACTIVO: 'Ya tienes una reserva activa o un préstamo en curso',
  BATERIA_INSUFICIENTE: 'La batería del patinete es demasiado baja para desbloquearlo',
  RESERVA_CADUCADA: 'Tu reserva ha caducado',
};

type FilaVehiculo = {
  id: string;
  tipo: TipoVehiculo;
  estado: EstadoVehiculo;
  bateria: number | null;
  estacion_id: string;
};

export function prestamosRouter(db: Database.Database, now: Reloj) {
  const router = Router();

  router.post('/vehiculos/:id/desbloquear', (req, res) => {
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
      .prepare('SELECT id, tipo, estado, bateria, estacion_id FROM vehiculo WHERE id = ?')
      .get(vehiculoId) as FilaVehiculo | undefined;
    if (!vehiculo) return res.status(404).json({ code: 'NOT_FOUND', message: 'Vehículo no encontrado' });

    const instante = now();

    const reservaPropia = db
      .prepare(
        `SELECT id, expira_en FROM reserva
         WHERE vehiculo_id = ? AND usuario_id = ? AND estado = 'ACTIVA'
         ORDER BY creada_en DESC LIMIT 1`,
      )
      .get(vehiculoId, usuarioId) as { id: string; expira_en: string } | undefined;

    const ultimaReserva = db
      .prepare(
        `SELECT usuario_id, expira_en, estado FROM reserva
         WHERE vehiculo_id = ?
         ORDER BY creada_en DESC LIMIT 1`,
      )
      .get(vehiculoId) as { usuario_id: string; expira_en: string; estado: string } | undefined;
    const reservaCaducadaPropia =
      ultimaReserva !== undefined &&
      ultimaReserva.estado === 'CADUCADA' &&
      ultimaReserva.usuario_id === usuarioId &&
      !hayPrestamoDesde(db, vehiculoId, ultimaReserva.expira_en);

    const excesos = (
      db
        .prepare(`SELECT fin FROM prestamo WHERE usuario_id = ? AND estado = 'FINALIZADO' AND excedido = 1`)
        .all(usuarioId) as { fin: string }[]
    ).map((f) => new Date(f.fin));

    const activos = db
      .prepare(
        `SELECT COUNT(*) AS n FROM (
           SELECT 1 FROM reserva WHERE usuario_id = ? AND estado = 'ACTIVA' AND vehiculo_id <> ?
           UNION ALL
           SELECT 1 FROM prestamo WHERE usuario_id = ? AND estado = 'EN_CURSO'
         )`,
      )
      .get(usuarioId, vehiculoId, usuarioId) as { n: number };

    const motivo = validarDesbloqueo({
      now: instante,
      vehiculo: { estado: vehiculo.estado, tipo: vehiculo.tipo, bateria: vehiculo.bateria },
      reservaPropia: reservaPropia ? { expiraEn: new Date(reservaPropia.expira_en) } : null,
      reservaCaducadaPropia,
      usuarioBloqueado: estaBloqueado(excesos, instante),
      tieneOtraReservaOPrestamoActivo: activos.n > 0,
    });
    if (motivo) return res.status(409).json({ code: motivo, message: MENSAJES[motivo] });

    const codigo = generarCodigoPrestamo((c) => existeCodigo(db, c));
    const id = randomUUID();
    const inicio = instante.toISOString();
    const desbloquear = db.transaction(() => {
      db.prepare(
        `INSERT INTO prestamo (id, codigo, vehiculo_id, usuario_id, estacion_origen_id, estacion_destino_id, inicio, fin, minutos, estado, excedido)
         VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, NULL, 'EN_CURSO', 0)`,
      ).run(id, codigo, vehiculoId, usuarioId, vehiculo.estacion_id, inicio);
      db.prepare(`UPDATE vehiculo SET estado = 'EN_USO', estacion_id = NULL WHERE id = ?`).run(vehiculoId);
      if (reservaPropia) {
        db.prepare(`UPDATE reserva SET estado = 'CONSUMIDA' WHERE id = ?`).run(reservaPropia.id);
      }
    });
    desbloquear();

    res.status(201).json({
      id,
      codigo,
      vehiculoId,
      usuarioId,
      estacionOrigenId: vehiculo.estacion_id,
      estacionDestinoId: null,
      inicio,
      fin: null,
      minutos: null,
      estado: 'EN_CURSO',
      excedido: false,
    });
  });

  // Solo lee: el préstamo EN_CURSO del usuario de la cabecera, o null.
  router.get('/prestamos/en-curso', (req, res) => {
    const cabecera = schemaCabecera.safeParse(req.headers);
    if (!cabecera.success) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Falta la cabecera X-Usuario-Id' });
    }
    const usuarioId = cabecera.data['x-usuario-id'];

    const usuario = db.prepare('SELECT id FROM usuario WHERE id = ?').get(usuarioId);
    if (!usuario) return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Usuario desconocido' });

    const fila = db
      .prepare(
        `SELECT id, codigo, vehiculo_id, usuario_id, estacion_origen_id, inicio, excedido
         FROM prestamo WHERE usuario_id = ? AND estado = 'EN_CURSO'
         ORDER BY inicio DESC LIMIT 1`,
      )
      .get(usuarioId) as
      | {
          id: string;
          codigo: string;
          vehiculo_id: string;
          usuario_id: string;
          estacion_origen_id: string;
          inicio: string;
          excedido: number;
        }
      | undefined;

    if (!fila) return res.json({ prestamo: null });
    res.json({
      prestamo: {
        id: fila.id,
        codigo: fila.codigo,
        vehiculoId: fila.vehiculo_id,
        usuarioId: fila.usuario_id,
        estacionOrigenId: fila.estacion_origen_id,
        estacionDestinoId: null,
        inicio: fila.inicio,
        fin: null,
        minutos: null,
        estado: 'EN_CURSO',
        excedido: fila.excedido === 1,
      },
    });
  });

  router.post('/prestamos/:id/devolver', (req, res) => {
    const cabecera = schemaCabecera.safeParse(req.headers);
    if (!cabecera.success) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Falta la cabecera X-Usuario-Id' });
    }
    const params = schemaParams.safeParse(req.params);
    if (!params.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: params.error.message });
    const cuerpo = schemaDevolver.safeParse(req.body);
    if (!cuerpo.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: cuerpo.error.message });

    const usuarioId = cabecera.data['x-usuario-id'];
    const prestamoId = params.data.id;
    const estacionId = 'estacionId' in cuerpo.data ? cuerpo.data.estacionId : null;
    const zonaId = 'zonaId' in cuerpo.data ? cuerpo.data.zonaId : null;

    const prestamo = db
      .prepare(
        `SELECT id, codigo, vehiculo_id, usuario_id, estacion_origen_id, inicio, excedido
         FROM prestamo WHERE id = ? AND estado = 'EN_CURSO'`,
      )
      .get(prestamoId) as
      | {
          id: string;
          codigo: string;
          vehiculo_id: string;
          usuario_id: string;
          estacion_origen_id: string;
          inicio: string;
          excedido: number;
        }
      | undefined;
    if (!prestamo) return res.status(404).json({ code: 'NOT_FOUND', message: 'Préstamo no encontrado' });

    const instante = now();
    const vehiculoFila = db
      .prepare('SELECT tipo, bateria FROM vehiculo WHERE id = ?')
      .get(prestamo.vehiculo_id) as { tipo: TipoVehiculo; bateria: number | null };

    let motivo: CodigoErrorDevolucion | CodigoErrorDevolucionLibre | null;
    if (zonaId === null) {
      const estacion = db.prepare('SELECT id, capacidad, activa FROM estacion WHERE id = ?').get(estacionId) as
        | { id: string; capacidad: number; activa: number }
        | undefined;
      const presentes = (
        db
          .prepare(
            `SELECT COUNT(*) AS n FROM vehiculo
             WHERE estacion_id = ? AND estado IN ('DISPONIBLE','RESERVADO','AVERIADO')`,
          )
          .get(estacionId) as { n: number }
      ).n;

      motivo = validarDevolucion({
        usuarioId,
        titularId: prestamo.usuario_id,
        estacion: estacion ? { activa: estacion.activa === 1 } : null,
        docksLibres: estacion ? estacion.capacidad - presentes : 0,
      });
    } else {
      const zona = db.prepare('SELECT tipo FROM zona WHERE id = ?').get(zonaId) as
        | { tipo: 'LIBRE' | 'PROHIBIDA' }
        | undefined;
      if (!zona) return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'La zona indicada no existe' });

      const finesLibres = (
        db
          .prepare(
            `SELECT fin FROM prestamo WHERE usuario_id = ? AND estado = 'FINALIZADO' AND zona_destino_id IS NOT NULL`,
          )
          .all(usuarioId) as { fin: string }[]
      ).map((f) => new Date(f.fin));

      motivo = validarDevolucionLibre({
        usuarioId,
        titularId: prestamo.usuario_id,
        tipo: vehiculoFila.tipo,
        zona,
        devolucionesLibresEnVentana: contarDevolucionesLibres(finesLibres, instante),
      });
    }
    if (motivo) return res.status(409).json({ code: motivo, message: MENSAJES_DEVOLUCION[motivo] });

    const inicio = new Date(prestamo.inicio);
    const minutos = calcularMinutos(inicio, instante);
    const fin = instante.toISOString();
    const excedido = superaLimite(inicio, instante);
    const bateria = bateriaTrasDevolucion(vehiculoFila.tipo, vehiculoFila.bateria, minutos);
    const bonos = db
      .prepare('SELECT tipo, desde, hasta FROM bono WHERE usuario_id = ?')
      .all(prestamo.usuario_id) as { tipo: TipoBono; desde: string; hasta: string }[];
    const bonoAplicado = bonoVigente(bonos, inicio);
    const importeCalculado = calcularImporte(vehiculoFila.tipo, minutos, bonoAplicado);
    const pagadosTitular = (
      db
        .prepare(`SELECT fin, importe_cent FROM prestamo WHERE usuario_id = ? AND estado = 'FINALIZADO'`)
        .all(prestamo.usuario_id) as { fin: string; importe_cent: number | null }[]
    ).map((f) => ({ fin: new Date(f.fin), importeCent: f.importe_cent }));
    const importeTope = aplicarTope(importeCalculado, totalPagadoDia(pagadosTitular, instante));

    const incidenciasVehiculo = db
      .prepare('SELECT vehiculo_id, usuario_id, gravedad, estado, creada_en FROM incidencia WHERE vehiculo_id = ?')
      .all(prestamo.vehiculo_id) as {
      vehiculo_id: string;
      usuario_id: string;
      gravedad: GravedadIncidencia;
      estado: EstadoIncidencia;
      creada_en: string;
    }[];
    // R7 (US-28) va la última: sustituye importe y recargo por 0.
    const sinCargo = titularReportoGrave(
      incidenciasVehiculo.map((i) => ({
        vehiculoId: i.vehiculo_id,
        usuarioId: i.usuario_id,
        gravedad: i.gravedad,
        creadaEn: new Date(i.creada_en),
      })),
      { usuarioId: prestamo.usuario_id, vehiculoId: prestamo.vehiculo_id, inicio },
    );
    const importeCent = sinCargo ? 0 : importeTope;
    // Exceso (R4) y devolución libre (C5) se suman; ninguno cuenta para el tope.
    const recargoCent = sinCargo ? 0 : calcularRecargo(excedido) + recargoDevolucionLibre(zonaId !== null);

    const devolver = db.transaction(() => {
      db.prepare(
        `UPDATE prestamo SET estado = 'FINALIZADO', fin = ?, estacion_destino_id = ?, zona_destino_id = ?, minutos = ?, excedido = ?, importe_cent = ?, recargo_cent = ?, bono_aplicado = ? WHERE id = ?`,
      ).run(fin, estacionId, zonaId, minutos, excedido ? 1 : 0, importeCent, recargoCent, bonoAplicado, prestamoId);
      if (zonaId === null) {
        db.prepare(
          `UPDATE vehiculo SET estado = ?, estacion_id = ?, zona_id = NULL, bateria = ? WHERE id = ?`,
        ).run(estadoAlDevolver(incidenciasVehiculo), estacionId, bateria, prestamo.vehiculo_id);
      } else {
        db.prepare(
          `UPDATE vehiculo SET estado = 'FUERA_DE_ESTACION', estacion_id = NULL, zona_id = ?, bateria = ? WHERE id = ?`,
        ).run(zonaId, bateria, prestamo.vehiculo_id);
      }
    });
    devolver();

    res.json({
      id: prestamo.id,
      codigo: prestamo.codigo,
      vehiculoId: prestamo.vehiculo_id,
      usuarioId: prestamo.usuario_id,
      estacionOrigenId: prestamo.estacion_origen_id,
      estacionDestinoId: estacionId,
      inicio: prestamo.inicio,
      fin,
      minutos,
      estado: 'FINALIZADO',
      excedido,
      importeCent,
      recargoCent,
      totalCent: importeCent + recargoCent,
      bonoAplicado,
    });
  });

  return router;
}

function existeCodigo(db: Database.Database, codigo: string): boolean {
  return db.prepare('SELECT 1 FROM prestamo WHERE codigo = ?').get(codigo) !== undefined;
}

// ¿Hay algún Prestamo del vehículo (de cualquier usuario y estado) con inicio >= desde?
function hayPrestamoDesde(db: Database.Database, vehiculoId: string, desde: string): boolean {
  const limite = new Date(desde).getTime();
  const inicios = db.prepare('SELECT inicio FROM prestamo WHERE vehiculo_id = ?').all(vehiculoId) as { inicio: string }[];
  return inicios.some((p) => new Date(p.inicio).getTime() >= limite);
}
