import { Router } from 'express';
import type Database from 'better-sqlite3';
import type { Reloj } from '../app.js';
import { reservasACaducar } from '../domain/reservas.js';
import { prestamosAExceder } from '../domain/prestamos.js';

type FilaReserva = {
  id: string;
  vehiculo_id: string;
  estado: 'ACTIVA' | 'CONSUMIDA' | 'CADUCADA';
  expira_en: string;
};

export function mantenimientoRouter(db: Database.Database, now: Reloj) {
  const router = Router();

  // Proceso del sistema: sin cabecera X-Usuario-Id ni cuerpo.
  router.post('/mantenimiento/ejecutar', (_req, res) => {
    const filas = db
      .prepare(
        'SELECT id, vehiculo_id, estado, expira_en FROM reserva ORDER BY creada_en ASC',
      )
      .all() as FilaReserva[];

    const idsACaducar = new Set(
      reservasACaducar(
        filas.map((f) => ({ id: f.id, estado: f.estado, expiraEn: new Date(f.expira_en) })),
        now(),
      ),
    );
    const caducar = filas.filter((f) => idsACaducar.has(f.id));

    const ejecutar = db.transaction(() => {
      for (const f of caducar) {
        db.prepare(`UPDATE reserva SET estado = 'CADUCADA' WHERE id = ?`).run(f.id);
        db.prepare(`UPDATE vehiculo SET estado = 'DISPONIBLE' WHERE id = ? AND estado = 'RESERVADO'`).run(
          f.vehiculo_id,
        );
      }
    });
    ejecutar();

    const instante = now();
    const enCurso = db
      .prepare(`SELECT id, inicio FROM prestamo WHERE estado = 'EN_CURSO' ORDER BY inicio ASC`)
      .all() as { id: string; inicio: string }[];
    const aExceder = prestamosAExceder(
      enCurso.map((p) => ({ id: p.id, estado: 'EN_CURSO' as const, inicio: new Date(p.inicio) })),
      instante,
    );
    const marcarExceso = db.transaction(() => {
      for (const id of aExceder) {
        db.prepare(`UPDATE prestamo SET excedido = 1 WHERE id = ?`).run(id);
      }
    });
    marcarExceso();

    res.status(200).json({ reservasCaducadas: caducar.map((f) => f.id) });
  });

  return router;
}
