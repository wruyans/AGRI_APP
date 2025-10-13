import express from 'express';
import { verifyJWT, requireRoles } from '../auth/middleware.js';
import * as repo from '../repositories/insumos.repo.mysql.js';

const router = express.Router();

// catálogos para formularios
router.get('/__meta',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try { res.json({ ok:true, data: await repo.getMeta() }); }
    catch (e) { next(e); }
  }
);

// listar (todos los roles)
router.get('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try { res.json({ ok:true, data: await repo.getAll() }); }
    catch (e) { next(e); }
  }
);

// crear (ADMIN/ENCARGADO/ADMINISTRATIVO)
router.post('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const { id_categoria_insumo, id_unidad_medida, nombre, descripcion, stock_minimo, costo_promedio } = req.body || {};
      if (!id_categoria_insumo || !id_unidad_medida || !nombre?.trim())
        return res.status(400).json({ ok:false, message:'Categoría, unidad y nombre son obligatorios' });
      const created = await repo.create({ id_categoria_insumo, id_unidad_medida, nombre, descripcion, stock_minimo, costo_promedio });
      res.status(201).json({ ok:true, data: created });
    } catch (e) { next(e); }
  }
);

// editar (ADMIN/ENCARGADO/ADMINISTRATIVO)
router.put('/:id',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const upd = await repo.update(req.params.id, req.body || {});
      if (!upd) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: upd });
    } catch (e) { next(e); }
  }
);

// (des)habilitar (ADMIN/ENCARGADO)
router.post('/:id/disable',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req,res,next) => {
    try {
      const ok = await repo.setActive(req.params.id, false);
      if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: await repo.getById(req.params.id) });
    } catch (e) { next(e); }
  }
);

router.post('/:id/enable',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req,res,next) => {
    try {
      const ok = await repo.setActive(req.params.id, true);
      if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: await repo.getById(req.params.id) });
    } catch (e) { next(e); }
  }
);

export default router;
