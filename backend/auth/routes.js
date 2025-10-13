// backend/auth/routes.js
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import {
  findUserByEmail,
  getRolesByUser,        // devuelve códigos: ['ADMIN', 'ENCARGADO', ...]
  getPermsByRoleIds,     // <— nombre correcto del export
  getRoleIdsByCodes,     // traduce códigos de rol -> IDs
  createRefreshSession,
  findRefreshSession,
  revokeSession,
} from '../repositories/auth.repo.mysql.js';
import { verifyJWT } from './middleware.js';

const router = express.Router();
router.use(cookieParser());

// ---------------- utils ----------------
function parseTimespan(ts) { // '15m' | '7d' -> ms
  const m = /^(\d+)([smhd])$/i.exec(ts);
  if (!m) return 0;
  const n = Number(m[1]);
  return { s:1e3, m:6e4, h:36e5, d:864e5 }[m[2].toLowerCase()] * n;
}

function setRefreshCookie(res, refreshRaw, jti) {
  const secure   = String(process.env.COOKIE_SECURE).toLowerCase() === 'true';
  const sameSite = process.env.COOKIE_SAMESITE || 'Lax';
  const domain   = process.env.COOKIE_DOMAIN || undefined;

  res.cookie('rt', `${jti}.${refreshRaw}`, {
    httpOnly: true,
    secure,
    sameSite,
    domain,              // vacío en local
    path: '/api/auth',
    maxAge: parseTimespan(process.env.REFRESH_EXPIRES_IN || '7d'),
  });
}

/** Calcula roles (códigos) + permisos (códigos) del usuario */
async function buildClaims(userId, email) {
  const roleCodes = await getRolesByUser(userId);        // ['ADMIN','ENCARGADO',...]
  const roleRows  = await getRoleIdsByCodes(roleCodes);  // [{id_rol, codigo}]
  const roleIds   = roleRows.map(r => r.id_rol);
  const permisos  = await getPermsByRoleIds(roleIds);    // ['tarea:ver', ...]
  return { roles: roleCodes, permisos };
}

async function issueAccessToken(userId, email) {
  const { roles, permisos } = await buildClaims(userId, email);
  const payload = { sub: userId, email, roles, permisos };
  const token = jwt.sign(
    payload,
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.ACCESS_EXPIRES_IN || '15m' }
  );
  return { token, payload };
}

// ---------------- routes ----------------
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ ok:false, message:'Email y password requeridos' });
    }

    const user = await findUserByEmail(email);
    if (!user || !user.activo) {
      return res.status(401).json({ ok:false, message:'Credenciales inválidas' });
    }

    const ok = await bcrypt.compare(password, user.password_hash || '');
    if (!ok) {
      return res.status(401).json({ ok:false, message:'Credenciales inválidas' });
    }

    const { token: accessToken, payload } = await issueAccessToken(user.id_usuario, user.email);

    // Refresh (cookie HttpOnly)
    const jti = crypto.randomUUID();
    const refreshRaw = crypto.randomUUID() + '.' + crypto.randomUUID();
    const token_hash = crypto.createHash('sha256').update(refreshRaw).digest('hex');
    const expira = new Date(Date.now() + parseTimespan(process.env.REFRESH_EXPIRES_IN || '7d'));
    await createRefreshSession({ id_usuario: user.id_usuario, jti, token_hash, expira_en: expira });

    setRefreshCookie(res, refreshRaw, jti);

    res.json({
      ok: true,
      data: {
        accessToken,
        profile: { id: user.id_usuario, email: user.email, roles: payload.roles }
      }
    });
  } catch (err) { next(err); }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const cookie = req.cookies?.rt || '';
    const dot = cookie.indexOf('.');
    if (dot <= 0) return res.status(401).json({ ok:false, message:'Sin refresh' });

    const jti = cookie.slice(0, dot);
    const refreshRaw = cookie.slice(dot + 1); // <-- toma todo lo que sigue (puede tener puntos)

    const sesion = await findRefreshSession(jti);
    if (!sesion || sesion.revocado) return res.status(401).json({ ok:false, message:'Refresh inválido' });
    if (new Date(sesion.expira_en) < new Date()) return res.status(401).json({ ok:false, message:'Refresh expirado' });

    const crypto = (await import('crypto')).default || (await import('crypto'));
    const hash = crypto.createHash('sha256').update(refreshRaw).digest('hex');
    if (hash !== sesion.token_hash) return res.status(401).json({ ok:false, message:'Refresh inválido' });

    const { token: accessToken } = await issueAccessToken(sesion.id_usuario);
    res.json({ ok:true, data:{ accessToken } });
  } catch (err) { next(err); }
});


router.post('/logout', async (req, res, next) => {
  try {
    const cookie = req.cookies?.rt || '';
    const [jti] = cookie.split('.', 1);
    if (jti) await revokeSession(jti);
    res.clearCookie('rt', { path:'/api/auth' });
    res.json({ ok:true, message:'Sesión cerrada' });
  } catch (err) { next(err); }
});

// Perfil a partir del access token
router.get('/me', verifyJWT, async (req, res) => {
  res.json({ ok:true, data: req.user }); // { sub, email?, roles, permisos }
});

export default router;
