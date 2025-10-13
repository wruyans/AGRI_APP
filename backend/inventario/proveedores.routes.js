import express from 'express';
import { verifyJWT, requireRoles } from '../auth/middleware.js';
import * as provRepo from '../repositories/proveedores.repo.mysql.js';
import * as piRepo from '../repositories/proveedor-insumos.repo.mysql.js';

const router = express.Router();

// -------- Proveedores --------

// listar (todos los roles)
router.get('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try { res.json({ ok:true, data: await provRepo.getAll() }); }
    catch (e) { next(e); }
  }
);

// crear (ADMIN/ENCARGADO/ADMINISTRATIVO)
router.post('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const { nombre, telefono, email, direccion } = req.body || {};
      if (!nombre || !String(nombre).trim()) return res.status(400).json({ ok:false, message:'El nombre es obligatorio' });
      const created = await provRepo.create({ nombre, telefono, email, direccion });
      res.status(201).json({ ok:true, data: created });
    } catch (e) { next(e); }
  }
);

// editar
router.put('/:id',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const { nombre, telefono, email, direccion } = req.body || {};
      if (!nombre || !String(nombre).trim()) return res.status(400).json({ ok:false, message:'El nombre es obligatorio' });
      const upd = await provRepo.update(req.params.id, { nombre, telefono, email, direccion });
      if (!upd) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: upd });
    } catch (e) { next(e); }
  }
);

// (des)habilitar
router.post('/:id/disable',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req,res,next) => {
    try {
      const ok = await provRepo.setActive(req.params.id, false);
      if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: await provRepo.getById(req.params.id) });
    } catch (e) { next(e); }
  }
);

router.post('/:id/enable',
  verifyJWT, requireRoles('ADMIN','ENCARGADO'),
  async (req,res,next) => {
    try {
      const ok = await provRepo.setActive(req.params.id, true);
      if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true, data: await provRepo.getById(req.params.id) });
    } catch (e) { next(e); }
  }
);

// -------- Lista de precios proveedor-insumo --------

// meta de insumos activos
router.get('/__meta',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try { res.json({ ok:true, data: await piRepo.metaInsumosActivos() }); }
    catch (e) { next(e); }
  }
);

// listar precios de un proveedor
router.get('/:id/insumos',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try { res.json({ ok:true, data: await piRepo.listByProveedor(req.params.id) }); }
    catch (e) { next(e); }
  }
);

// upsert precio
router.post('/:id/insumos',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const { id_insumo, precio_unitario, tiempo_entrega_dias } = req.body || {};
      if (!id_insumo || !precio_unitario) return res.status(400).json({ ok:false, message:'id_insumo y precio_unitario son obligatorios' });
      await piRepo.upsert({ id_proveedor: req.params.id, id_insumo, precio_unitario, tiempo_entrega_dias });
      res.status(201).json({ ok:true });
    } catch (e) { next(e); }
  }
);

// eliminar relación
router.delete('/:id/insumos/:id_insumo',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const ok = await piRepo.remove(req.params.id, req.params.id_insumo);
      if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
      res.json({ ok:true });
    } catch (e) { next(e); }
  }
);

export default router;
