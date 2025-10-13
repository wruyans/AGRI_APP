import express from 'express';
import {
  listUsers, getUser, createUser, updateUserBasic, setPassword,
  setUserRolesByCodes, removeRoleByCode, listRoles,
  setActive, deleteUser               // ⬅️ NUEVO
} from '../repositories/users.repo.mysql.js';
const router = express.Router();

/** LISTAR usuarios */
router.get('/', async (req, res, next) => {
  try {
    const users = await listUsers();
    res.json({ ok: true, data: users });
  } catch (e) { next(e); }
});

/** OBTENER uno */
router.get('/:id', async (req, res, next) => {
  try {
    const u = await getUser(req.params.id);
    if (!u) return res.status(404).json({ ok:false, message:'No encontrado' });
    res.json({ ok:true, data: u });
  } catch (e) { next(e); }
});

/** CREAR usuario + roles (roles por CÓDIGO: ['ADMIN','OPERARIO',...]) */
router.post('/', async (req, res, next) => {
  try {
    const { nombre, email, password, activo = 1, roles = [] } = req.body || {};
    if (!nombre || !email || !password) {
      return res.status(400).json({ ok:false, message:'nombre, email y password son obligatorios' });
    }
    const u = await createUser({
      nombre, email, password,
      activo: Number(activo) ? 1 : 0,
      roles // <- códigos de rol
    });
    res.status(201).json({ ok:true, data: u });
  } catch (e) { next(e); }
});

/** ACTUALIZAR datos básicos */
router.put('/:id', async (req, res, next) => {
  try {
    const { nombre, email, activo } = req.body || {};
    const u = await updateUserBasic(req.params.id, {
      nombre: nombre ?? undefined,
      email: email ?? undefined,
      activo: typeof activo === 'number' ? activo : undefined,
    });
    if (!u) return res.status(404).json({ ok:false, message:'No encontrado' });
    res.json({ ok:true, data: u });
  } catch (e) { next(e); }
});

/** RESET password */
router.post('/:id/reset-password', async (req, res, next) => {
  try {
    const { password } = req.body || {};
    if (!password) return res.status(400).json({ ok:false, message:'password es obligatorio' });
    const ok = await setPassword(req.params.id, password);
    if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
    res.json({ ok:true, message:'Password actualizado' });
  } catch (e) { next(e); }
});

/** REEMPLAZAR roles (roles por CÓDIGO) */
router.put('/:id/roles', async (req, res, next) => {
  try {
    const roles = Array.isArray(req.body?.roles) ? req.body.roles : [];
    const u = await setUserRolesByCodes(req.params.id, roles);
    res.json({ ok:true, data: u });
  } catch (e) { next(e); }
});

/** QUITAR 1 rol por CÓDIGO */
router.delete('/:id/roles/:roleCode', async (req, res, next) => {
  try {
    const ok = await removeRoleByCode(req.params.id, req.params.roleCode);
    if (!ok) return res.status(404).json({ ok:false, message:'Rol o usuario no encontrado' });
    const u = await getUser(req.params.id);
    res.json({ ok:true, data: u });
  } catch (e) { next(e); }
});

/** LISTAR roles disponibles (códigos y nombres) */
router.get('/__meta/roles/all', async (req, res, next) => {
  try {
    const roles = await listRoles();
    res.json({ ok:true, data: roles });
  } catch (e) { next(e); }
});

// (DES)HABILITAR
router.post('/:id/disable', async (req, res, next) => {
  try {
    const ok = await setActive(req.params.id, false);
    if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
    const u = await getUser(req.params.id);
    res.json({ ok:true, data:u });
  } catch (e) { next(e); }
});
router.post('/:id/enable', async (req, res, next) => {
  try {
    const ok = await setActive(req.params.id, true);
    if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
    const u = await getUser(req.params.id);
    res.json({ ok:true, data:u });
  } catch (e) { next(e); }
});

// ELIMINAR (intenta borrado duro; si hay referencias → 409)
router.delete('/:id', async (req, res, next) => {
  try {
    const ok = await deleteUser(req.params.id);
    if (!ok) return res.status(404).json({ ok:false, message:'No encontrado' });
    res.json({ ok:true, message:'Usuario eliminado' });
  } catch (e) { next(e); }
});

export default router;
