import { pool } from '../db/mysql.js';

export async function findUserByEmail(email) {
  const [rows] = await pool.query(
    'SELECT id_usuario, email, password_hash, activo FROM usuario WHERE email=?',
    [email]
  );
  return rows[0] || null;
}

export async function getRolesByUser(id_usuario) {
  const [rows] = await pool.query(`
    SELECT r.id_rol, r.codigo
    FROM usuario_rol ur
    JOIN rol r ON r.id_rol = ur.id_rol
    WHERE ur.id_usuario = ?`, [id_usuario]);
  // Devuelve códigos estables: ['ADMIN', 'ENCARGADO', ...]
  return rows.map(r => r.codigo);
}

export async function getPermsByRoleIds(roleIds) {
  if (!roleIds.length) return [];
  const [rows] = await pool.query(`
    SELECT DISTINCT p.codigo
    FROM rol_permiso rp
    JOIN permiso p ON p.id_permiso = rp.id_permiso
    WHERE rp.id_rol IN (${roleIds.map(()=>'?').join(',')})
  `, roleIds);
  return rows.map(r => r.codigo);
}

export async function createRefreshSession({ id_usuario, jti, token_hash, expira_en }) {
  await pool.query(
    `INSERT INTO sesion_refresh (id_usuario, jti, token_hash, expira_en) VALUES (?,?,?,?)`,
    [id_usuario, jti, token_hash, expira_en]
  );
}

export async function findRefreshSession(jti) {
  const [rows] = await pool.query(
    `SELECT * FROM sesion_refresh WHERE jti=? AND revocado=0`,
    [jti]
  );
  return rows[0] || null;
}

export async function revokeSession(jti) {
  await pool.query(`UPDATE sesion_refresh SET revocado=1 WHERE jti=?`, [jti]);
}

/** Utilidad: obtener IDs de rol desde códigos */
export async function getRoleIdsByCodes(roleCodes = []) {
  if (!roleCodes.length) return [];
  const [rows] = await pool.query(
    `SELECT id_rol, codigo FROM rol WHERE codigo IN (${roleCodes.map(()=>'?').join(',')})`,
    roleCodes
  );
  return rows; // [{id_rol, codigo}]
}
