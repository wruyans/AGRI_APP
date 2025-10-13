// backend/lotes/routes.js
import express from 'express';
import { verifyJWT, requireRoles } from '../auth/middleware.js';
import * as repo from '../repositories/lotes.repo.mysql.js';

const router = express.Router();
const ANY = ['ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'];

// Listar (básico)
router.get('/',
  verifyJWT, requireRoles(...ANY),
  async (req, res, next) => {
    try { res.json({ ok:true, data: await repo.getAll() }); }
    catch (e) { next(e); }
  }
);

// Seguimiento (resumen por lote)
router.get('/seguimiento',
  verifyJWT, requireRoles(...ANY),
  async (req,res,next)=>{
    try { res.json({ ok:true, data: await repo.seguimiento() }); }
    catch(e){ next(e); }
  }
);

// Historial por lote
router.get('/:id/historial',
  verifyJWT, requireRoles(...ANY),
  async (req,res,next)=>{
    try { res.json({ ok:true, data: await repo.historial(Number(req.params.id)) }); }
    catch(e){ next(e); }
  }
);

// Crear (ADMIN/ENCARGADO)
router.post('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req, res, next) => {
    try {
      const { nombre, ubicacion, area_m2 } = req.body || {};
      if (!nombre || !String(nombre).trim()) return res.status(400).json({ ok:false, message:'El nombre es obligatorio' });
      const created = await repo.create({ nombre, ubicacion, area_m2 });
      res.status(201).json({ ok:true, data: created });
    } catch (e) { next(e); }
  }
);

// Editar (ADMIN/ENCARGADO)
router.put('/:id',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req, res, next) => {
    try {
      const { nombre, ubicacion, area_m2 } = req.body || {};
      if (!nombre || !String(nombre).trim()) return res.status(400).json({ ok:false, message:'El nombre es obligatorio' });
      const upd = await repo.update(req.params.id, { nombre, ubicacion, area_m2 });
      if (!upd) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: upd });
    } catch (e) { next(e); }
  }
);

// (Des)habilitar (ADMIN/ENCARGADO)
router.post('/:id/disable',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req, res, next) => {
    try {
      const ok = await repo.setActive(req.params.id, false);
      if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: await repo.getById(req.params.id) });
    } catch (e) { next(e); }
  }
);

router.post('/:id/enable',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req, res, next) => {
    try {
      const ok = await repo.setActive(req.params.id, true);
      if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: await repo.getById(req.params.id) });
    } catch (e) { next(e); }
  }
);

export default router;
