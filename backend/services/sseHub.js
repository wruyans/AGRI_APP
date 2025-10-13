// backend/services/sseHub.js
import jwt from 'jsonwebtoken';

const clients = new Set(); // { res, user }

export function addClient(res, user) {
  clients.add({ res, user });
}
export function removeClient(res) {
  for (const c of clients) if (c.res === res) clients.delete(c);
}

/** Notificar nueva incidencia a ADMIN/ENCARGADO */
export function broadcastIncidenciaNueva(payload) {
  const data = JSON.stringify({ type: 'incidencia.nueva', data: payload });
  for (const { res, user } of clients) {
    const roles = new Set(user?.roles || []);
    if (roles.has('ADMIN') || roles.has('ENCARGADO')) {
      res.write(`data: ${data}\n\n`);
    }
  }
}

/** Verifica el token JWT enviado por query (?token=...) para SSE */
export function verifySseToken(token, secret) {
  if (!token) return null;
  try {
    const p = jwt.verify(token, secret);
    return { id_usuario: p.sub, email: p.email, roles: p.roles || [] };
  } catch {
    return null;
  }
}
