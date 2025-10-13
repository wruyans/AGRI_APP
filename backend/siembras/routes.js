// backend/siembras/routes.js
import express from 'express';
import { verifyJWT, requireRoles } from '../auth/middleware.js';
import * as repo from '../repositories/siembras.repo.mysql.js';

const router = express.Router();
const ANY = ['ADMIN','ENCARGADO','OPERARIO','ADMINISTRATIVO'];

// ---- helpers ----
function toBool(v) {
  const s = String(v ?? '').trim().toLowerCase();
  return s === '1' || s === 'true' || s === 'yes';
}
const ESTADOS_LIST = new Set(['activas', 'todas', 'finalizadas']);
const MI_ESTADOS = new Set(['pendiente','en_progreso','completada']);

// ---- META ----
router.get('/__meta', verifyJWT, requireRoles(...ANY), async (req, res, next) => {
  try {
    const data = await repo.getMeta();
    res.json({ ok: true, data });
  } catch (e) { next(e); }
});

// ---- LISTADO (?id_lote=&estado=activas|todas|finalizadas&mine=1/true/yes) ----
router.get('/', verifyJWT, requireRoles(...ANY), async (req, res, next) => {
  try {
    const id_lote = req.query.id_lote ? Number(req.query.id_lote) : null;
    const estado  = req.query.estado ? String(req.query.estado) : null;

    if (estado && !ESTADOS_LIST.has(estado)) {
      return res.status(400).json({ ok:false, message:'Parámetro estado inválido' });
    }

    const mine    = toBool(req.query.mine);
    const currentUserId = req.user?.sub || null;

    // Si pide mine pero no hay usuario (no debería pasar con verifyJWT), corta
    if (mine && !currentUserId) {
      return res.status(401).json({ ok:false, message:'Sesión inválida' });
    }

    const data = await repo.list({ id_lote, estado, mine, currentUserId });
    res.json({ ok: true, data });
  } catch (e) { next(e); }
});

// ...imports y código existente arriba
// GET detalle de una siembra
router.get('/:id', verifyJWT, requireRoles(...ANY), async (req, res, next) => {
  try {
    const data = await repo.getDetail(Number(req.params.id), req.user?.sub || null);
    if (!data) return res.status(404).json({ ok:false, message:'No encontrado' });
    res.json({ ok:true, data });
  } catch (e) { next(e); }
});


// ---- CREAR (con asignaciones iniciales) ----
router.post('/', verifyJWT, requireRoles('ADMIN','ENCARGADO'), async (req, res, next) => {
  try {
    const {
      id_lote, nuevo_lote,
      id_cultivo, variedad, fecha_siembra, fecha_estimada_cosecha, observaciones,
      operarios, insumos_plan
    } = req.body || {};

    if ((!id_lote && !nuevo_lote) || !id_cultivo || !fecha_siembra) {
      return res.status(400).json({ ok:false, message:'Debes enviar (id_lote o nuevo_lote), id_cultivo y fecha_siembra' });
    }

    const created = await repo.createWithExtras({
      id_lote, nuevo_lote,
      id_cultivo, variedad, fecha_siembra, fecha_estimada_cosecha, observaciones,
      operarios, insumos_plan
    });

    res.status(201).json({ ok: true, data: created });
  } catch (e) { next(e); }
});

// ---- Reemplazar asignaciones de operarios ----
router.post('/:id/operarios', verifyJWT, requireRoles('ADMIN','ENCARGADO'), async (req, res, next) => {
  try {
    const siembraId = Number(req.params.id);
    if (!siembraId) return res.status(400).json({ ok:false, message:'ID inválido' });

    const arr = Array.isArray(req.body?.operarios) ? req.body.operarios.map(Number).filter(Boolean) : [];
    await repo.replaceOperarios(siembraId, arr);
    res.json({ ok:true });
  } catch (e) { next(e); }
});

// ---- Operario cambia su propio estado: pendiente | en_progreso | completada ----
router.patch('/:id/mi-estado', verifyJWT, requireRoles(...ANY), async (req, res, next) => {
  try {
    const siembraId = Number(req.params.id);
    if (!siembraId) return res.status(400).json({ ok:false, message:'ID inválido' });

    const estado = String(req.body?.estado || '').toLowerCase();
    if (!MI_ESTADOS.has(estado)) {
      return res.status(400).json({ ok:false, message:'Estado inválido' });
    }

    const ok = await repo.updateEstadoOperario(siembraId, req.user?.sub, estado);
    if (!ok) return res.status(404).json({ ok:false, message:'No asignado o siembra inexistente' });
    res.json({ ok:true });
  } catch (e) { next(e); }
});

// ---- Cosechar (ADMIN/ENCARGADO) ----
router.patch('/:id/cosechar', verifyJWT, requireRoles('ADMIN','ENCARGADO'), async (req, res, next) => {
  try {
    const siembraId = Number(req.params.id);
    if (!siembraId) return res.status(400).json({ ok:false, message:'ID inválido' });

    const ok = await repo.cosechar(siembraId, req.body?.fecha || null);
    if (!ok) return res.status(404).json({ ok:false, message:'No encontrado o ya cosechado' });
    res.json({ ok:true });
  } catch (e) { next(e); }
});

export default router;
