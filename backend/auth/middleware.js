// backend/auth/middleware.js
import jwt from 'jsonwebtoken';

/**
 * Extrae el access token del header Authorization (Bearer …)
 * y, como fallback, de una cookie (por si decides guardarlo ahí).
 */
function getAccessToken(req) {
  const auth = req.headers?.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7);
  const c = req.cookies || {};
  return c.accessToken || c.token || null; // fallback opcional
}

export function verifyJWT(req, res, next) {
  const token = getAccessToken(req);
  if (!token) {
    return res.status(401).json({ ok: false, message: 'No autenticado (sin token)' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

    // Normaliza el payload para que SIEMPRE exista req.user.id_usuario
    const id_usuario =
      payload.id_usuario ??
      payload.user_id ??
      payload.id ??
      payload.sub ??
      null;

    const rolesRaw = payload.roles ?? payload.role ?? [];
    const roles = Array.isArray(rolesRaw) ? rolesRaw : [rolesRaw];

    const permsRaw = payload.permisos ?? payload.permissions ?? [];
    const permisos = Array.isArray(permsRaw) ? permsRaw : [permsRaw];

    req.user = {
      ...payload,
      id_usuario: id_usuario ? Number(id_usuario) : null,
      roles,
      permisos,
    };

    // Para rutas que necesitan el id del usuario (ej. incidencias → id_reportante)
    if (!req.user.id_usuario) {
      return res.status(401).json({
        ok: false,
        message: 'Token válido, pero sin id_usuario en el payload',
      });
    }

    next();
  } catch {
    return res.status(401).json({ ok: false, message: 'Token inválido/expirado' });
  }
}

export function requireRoles(...rolesPermitidos) {
  const allowed = rolesPermitidos.map((r) => String(r).toUpperCase());
  return (req, res, next) => {
    const userRoles = (req.user?.roles || []).map((r) => String(r).toUpperCase());
    const ok = userRoles.some((r) => allowed.includes(r));
    if (!ok) return res.status(403).json({ ok: false, message: 'Sin permisos (rol)' });
    next();
  };
}

export function requirePerms(...perms) {
  const needed = perms.map((p) => String(p));
  return (req, res, next) => {
    const userPerms = (req.user?.permisos || []).map((p) => String(p));
    const ok = needed.every((p) => userPerms.includes(p));
    if (!ok) return res.status(403).json({ ok: false, message: 'Sin permisos (permiso)' });
    next();
  };
}
