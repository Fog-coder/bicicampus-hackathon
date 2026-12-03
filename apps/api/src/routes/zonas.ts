import { Router } from 'express';
import type Database from 'better-sqlite3';
import { z } from 'zod';
import { puedeCrearZona, type RolUsuario } from '../domain/zonas.js';

const schemaCabecera = z.object({ 'x-usuario-id': z.string().min(1) });
const schemaCuerpo = z.object({
  nombre: z.string().trim().min(1),
  tipo: z.enum(['LIBRE', 'PROHIBIDA']),
});

export function zonasRouter(db: Database.Database) {
  const router = Router();

  router.get('/zonas', (_req, res) => {
    res.json(db.prepare('SELECT id, nombre, tipo FROM zona ORDER BY id').all());
  });

  router.post('/zonas', (req, res) => {
    const cabecera = schemaCabecera.safeParse(req.headers);
    if (!cabecera.success) {
      return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Falta la cabecera X-Usuario-Id' });
    }
    const usuario = db
      .prepare('SELECT rol FROM usuario WHERE id = ?')
      .get(cabecera.data['x-usuario-id']) as { rol: RolUsuario } | undefined;
    if (!usuario) return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Usuario desconocido' });
    if (!puedeCrearZona(usuario.rol)) {
      return res.status(409).json({ code: 'ROL_NO_AUTORIZADO', message: 'Solo el gestor puede crear zonas' });
    }

    const cuerpo = schemaCuerpo.safeParse(req.body);
    if (!cuerpo.success) return res.status(422).json({ code: 'VALIDATION_ERROR', message: cuerpo.error.message });

    const crear = db.transaction(() => {
      const { max } = db.prepare('SELECT MAX(CAST(SUBSTR(id, 3) AS INTEGER)) AS max FROM zona').get() as {
        max: number | null;
      };
      const id = `Z-${String((max ?? 0) + 1).padStart(2, '0')}`;
      db.prepare('INSERT INTO zona (id, nombre, tipo) VALUES (?, ?, ?)').run(id, cuerpo.data.nombre, cuerpo.data.tipo);
      return id;
    });
    const id = crear();

    res.status(201).json({ id, nombre: cuerpo.data.nombre, tipo: cuerpo.data.tipo });
  });

  return router;
}
