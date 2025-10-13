import express from 'express';
import { verifyJWT, requireRoles } from '../auth/middleware.js';
import * as repo from '../repositories/tareas.repo.mysql.js';

const router = express.Router();

// Meta catálogos (agrega lotes/siembras)
router.get('/__meta',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req, res, next) => {
    try {
      const meta = await repo.getMeta();
      res.json({ ok:true, data: meta });
    } catch (e) { next(e); }
  }
);

// Listar tareas con filtros: mine=1&id_lote=..&id_siembra=..
router.get('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req, res, next) => {
    try {
      const roles = req.user?.roles || [];
      const isOperarioOnly = roles.includes('OPERARIO') && !roles.some(r =>
        r === 'ADMIN' || r === 'ENCARGADO' || r === 'ADMINISTRATIVO'
      );

      const mineParam = ['1','true','yes'].includes(String(req.query.mine || '').toLowerCase());
      const id_lote   = req.query.id_lote ? Number(req.query.id_lote) : null;
      const id_siembra= req.query.id_siembra ? Number(req.query.id_siembra) : null;

      // 🔒 Si es SOLO operario, siempre “mine”; otros roles pueden elegir por query
      const assignedUserId = isOperarioOnly ? req.user.sub : (mineParam ? req.user.sub : null);

      const rows = await repo.getAll({
        assignedUserId,
        id_lote,
        id_siembra
      });
      res.json({ ok:true, data: rows });
    } catch (e) { next(e); }
  }
);

// Crear tarea (ADMIN, ENCARGADO)
router.post('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req, res, next) => {
    try {
      const { titulo, descripcion, id_tipo_tarea, id_estado_tarea, fecha_programada, id_lote, id_siembra } = req.body || {};
      if (!titulo || !id_tipo_tarea) {
        return res.status(400).json({ ok:false, message: 'titulo e id_tipo_tarea son obligatorios' });
      }
      const t = await repo.create({ titulo, descripcion, id_tipo_tarea, id_estado_tarea, fecha_programada, id_lote, id_siembra });
      res.status(201).json({ ok:true, data: t });
    } catch (e) { next(e); }
  }
);

// Ver detalle
router.get('/:id',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req, res, next) => {
    try {
      const t = await repo.getById(req.params.id);
      if (!t) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: t });
    } catch (e) { next(e); }
  }
);

// Asignar operario (ADMIN, ENCARGADO)
router.post('/:id/asignar',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req, res, next) => {
    try {
      const { id_usuario } = req.body || {};
      if (!id_usuario) return res.status(400).json({ ok:false, message:'id_usuario es obligatorio' });
      const t = await repo.assignUser(req.params.id, id_usuario);
      res.json({ ok:true, data: t });
    } catch (e) { next(e); }
  }
);

// Cambiar estado (OPERARIO si está asignado; ENCARGADO/ADMIN siempre)
router.patch('/:id/estado',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO'),
  async (req, res, next) => {
    try {
      const { id_estado_tarea } = req.body || {};
      if (!id_estado_tarea) return res.status(400).json({ ok:false, message:'id_estado_tarea es obligatorio' });

      const roles = req.user?.roles || [];
      const isOperario = roles.includes('OPERARIO');

      if (isOperario) {
        const assigned = await repo.isUserAssigned(req.params.id, req.user.sub);
        if (!assigned) return res.status(403).json({ ok:false, message:'No puedes cambiar estado: no estás asignado' });
      }

      const t = await repo.updateEstado(req.params.id, id_estado_tarea);
      res.json({ ok:true, data: t });
    } catch (e) { next(e); }
  }
);

export default router;
