import express from 'express';
import { verifyJWT, requireRoles } from '../auth/middleware.js';
import { getMeta, crearMovimiento, listRecent } from '../repositories/movimientos.repo.mysql.js';

const router = express.Router();

// catálogos
router.get('/__meta',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try { res.json({ ok:true, data: await getMeta() }); }
    catch (e) { next(e); }
  }
);

// recientes
router.get('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      res.json({ ok:true, data: await listRecent(limit) });
    } catch (e) { next(e); }
  }
);

// crear movimiento (ADMIN/ENCARGADO/ADMINISTRATIVO)
router.post('/',
  verifyJWT, requireRoles('ADMIN','ENCARGADO','ADMINISTRATIVO'),
  async (req,res,next) => {
    try {
      const result = await crearMovimiento({ ...req.body, id_usuario: req.user.sub });
      res.status(201).json({ ok:true, data: result });
    } catch (e) { next(e); }
  }
);

export default router;
