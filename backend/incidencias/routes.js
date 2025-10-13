// backend/incidencias/routes.js
import express from 'express';
import { verifyJWT, requireRoles } from '../auth/middleware.js';
import * as repo from '../repositories/incidencias.repo.mysql.js';

const router = express.Router();

// Listado
router.get(
  '/',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO', 'OPERARIO', 'ADMINISTRATIVO'),
  async (req, res, next) => {
    try {
      const estado = req.query.estado || null; // 'abierta' | 'cerrada' | null
      const rows = await repo.list({ estado });
      res.json({ ok: true, data: rows });
    } catch (err) {
      next(err);
    }
  }
);

// Catálogo de tipos
router.get(
  '/tipos',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO', 'OPERARIO', 'ADMINISTRATIVO'),
  async (_req, res, next) => {
    try {
      const rows = await repo.getTipos();
      res.json({ ok: true, data: rows });
    } catch (err) {
      next(err);
    }
  }
);


// backend/incidencias/routes.js (solo el handler POST)
router.post(
  '/',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO', 'OPERARIO'),
  async (req, res, next) => {
    try {
      const {
        id_tipo_incidencia,
        id_lote,
        id_tarea = null,
        id_siembra = null,
        titulo = null,
        descripcion = null,
        severidad = null,
        ubicacion_lote = null,
      } = req.body;

      if (!id_tipo_incidencia || !id_lote) {
        return res.status(400).json({ ok: false, message: 'id_tipo_incidencia e id_lote son obligatorios' });
      }

      const id_reportante =
        req.user?.id_usuario ?? req.user?.id ?? req.user?.userId ?? req.user?.sub ?? null;

      if (!id_reportante) {
        return res.status(401).json({ ok: false, message: 'No autenticado (sin id_reportante)' });
      }

      const data = await repo.create({
        id_tipo_incidencia: Number(id_tipo_incidencia),
        id_lote: Number(id_lote),
        id_tarea: id_tarea ? Number(id_tarea) : null,
        id_siembra: id_siembra ? Number(id_siembra) : null,
        titulo: titulo ? String(titulo).trim() : null,
        descripcion: descripcion ? String(descripcion).trim() : null,
        severidad: severidad || null,
        ubicacion_lote: ubicacion_lote ? String(ubicacion_lote).trim() : null,
        id_reportante,
      });

      res.status(201).json({ ok: true, data });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/incidencias/:id/estado  (solo ADMIN y ENCARGADO)
router.patch(
  '/:id/estado',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO'),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const { estado } = req.body || {};

      if (!id) return res.status(400).json({ ok: false, message: 'ID inválido' });
      if (!['abierta', 'cerrada'].includes(estado)) {
        return res.status(400).json({ ok: false, message: "Estado inválido. Usa 'abierta' o 'cerrada'." });
      }

      const ok = await repo.updateEstado(id, estado);
      if (!ok) return res.status(404).json({ ok: false, message: 'Incidencia no encontrada' });

      res.json({ ok: true, message: 'Estado actualizado' });
    } catch (err) {
      next(err);
    }
  }
);



export default router;




