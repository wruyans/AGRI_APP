import { pool } from '../db/mysql.js';
import bcrypt from 'bcryptjs';

async function _roleCodesByUser(id_usuario, conn = pool) {
  const [rows] = await conn.query(`
    SELECT r.codigo
    FROM usuario_rol ur
    JOIN rol r ON r.id_rol = ur.id_rol
    WHERE ur.id_usuario = ?`, [id_usuario]);
  return rows.map(r => r.codigo);
}

export async function listUsers() {
  const [rows] = await pool.query(
    'SELECT id_usuario, nombre, email, activo, created_at, updated_at FROM usuario ORDER BY id_usuario'
  );
  for (const u of rows) {
    u.roles = await _roleCodesByUser(u.id_usuario);
  }
  return rows;
}

export async function getUser(id_usuario) {
  const [rows] = await pool.query(
    'SELECT id_usuario, nombre, email, activo, created_at, updated_at FROM usuario WHERE id_usuario=?',
    [Number(id_usuario)]
  );
  const user = rows[0] || null;
  if (!user) return null;
  user.roles = await _roleCodesByUser(user.id_usuario);
  return user;
}

export async function createUser({ nombre, email, password, activo = 1, roles = [] }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const password_hash = await bcrypt.hash(password, 10);
    const [ins] = await conn.query(
      'INSERT INTO usuario (nombre, email, password_hash, activo, created_at) VALUES (?,?,?,?,NOW())',
      [nombre, email, password_hash, activo ? 1 : 0]
    );
    const id_usuario = ins.insertId;

    if (roles.length) {
      const [roleRows] = await conn.query(
        `SELECT id_rol, codigo FROM rol WHERE codigo IN (${roles.map(()=>'?').join(',')})`,
        roles
      );
      if (roleRows.length !== roles.length) throw new Error('Alguno de los roles no existe');
      const values = roleRows.map(r => [id_usuario, r.id_rol]);
      await conn.query('INSERT INTO usuario_rol (id_usuario, id_rol) VALUES ?', [values]);
    }

    await conn.commit();
    const user = await getUser(id_usuario);
    return user;
  } catch (e) {
    await conn.rollback();
    if (e && e.code === 'ER_DUP_ENTRY') { e.status = 409; e.message = 'Email ya está en uso'; }
    throw e;
  } finally {
    conn.release();
  }
}

export async function updateUserBasic(id_usuario, { nombre, email, activo }) {
  try {
    const [res] = await pool.query(
      `UPDATE usuario SET
         nombre = COALESCE(?, nombre),
         email  = COALESCE(?, email),
         activo = COALESCE(?, activo),
         updated_at = NOW()
       WHERE id_usuario = ?`,
      [nombre ?? null, email ?? null, typeof activo === 'number' ? activo : null, Number(id_usuario)]
    );
    if (res.affectedRows === 0) return null;
    return await getUser(id_usuario);
  } catch (e) {
    if (e && e.code === 'ER_DUP_ENTRY') { e.status = 409; e.message = 'Email ya está en uso'; }
    throw e;
  }
}

export async function setPassword(id_usuario, newPassword) {
  const hash = await bcrypt.hash(newPassword, 10);
  const [res] = await pool.query(
    'UPDATE usuario SET password_hash=?, updated_at=NOW() WHERE id_usuario=?',
    [hash, Number(id_usuario)]
  );
  return res.affectedRows === 1;
}

export async function setUserRolesByCodes(id_usuario, roleCodes = []) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query('DELETE FROM usuario_rol WHERE id_usuario=?', [Number(id_usuario)]);
    if (roleCodes.length) {
      const [roles] = await conn.query(
        `SELECT id_rol, codigo FROM rol WHERE codigo IN (${roleCodes.map(()=>'?').join(',')})`,
        roleCodes
      );
      if (roles.length !== roleCodes.length) throw new Error('Alguno de los roles no existe');
      const values = roles.map(r => [Number(id_usuario), r.id_rol]);
      await conn.query('INSERT INTO usuario_rol (id_usuario, id_rol) VALUES ?', [values]);
    }

    await conn.commit();
    return await getUser(id_usuario);
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function removeRoleByCode(id_usuario, roleCode) {
  const [rows] = await pool.query('SELECT id_rol FROM rol WHERE codigo=?', [roleCode]);
  const r = rows[0];
  if (!r) return false;
  const [res] = await pool.query(
    'DELETE FROM usuario_rol WHERE id_usuario=? AND id_rol=?',
    [Number(id_usuario), r.id_rol]
  );
  return res.affectedRows === 1;
}

export async function listRoles() {
  const [rows] = await pool.query('SELECT id_rol, codigo, nombre, descripcion FROM rol ORDER BY codigo');
  return rows;
}

// al principio ya tienes: import { pool } from '../db/mysql.js'; import bcrypt from 'bcryptjs';

export async function setActive(id_usuario, active) {
  const [res] = await pool.query(
    'UPDATE usuario SET activo=?, updated_at=NOW() WHERE id_usuario=?',
    [active ? 1 : 0, Number(id_usuario)]
  );
  return res.affectedRows === 1;
}

export async function deleteUser(id_usuario) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM usuario_rol WHERE id_usuario=?', [Number(id_usuario)]);
    await conn.query('DELETE FROM sesion_refresh WHERE id_usuario=?', [Number(id_usuario)]);
    const [res] = await conn.query('DELETE FROM usuario WHERE id_usuario=?', [Number(id_usuario)]);
    await conn.commit();
    return res.affectedRows === 1;
  } catch (e) {
    await conn.rollback();
    // Si hay FKs (tareas, movimientos, etc.) bloqueando borrado duro:
    if (e && (e.code === 'ER_ROW_IS_REFERENCED_2' || e.errno === 1451)) {
      e.status = 409;
      e.message = 'No se puede eliminar: tiene registros asociados. Deshabilítalo en su lugar.';
    }
    throw e;
  } finally {
    conn.release();
  }
}
