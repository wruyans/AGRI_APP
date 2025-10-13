import { pool } from '../db/mysql.js';

export async function getAll() {
  const [rows] = await pool.query(`
    SELECT id_proveedor, nombre, telefono, email, direccion, activo, created_at, updated_at
    FROM proveedor ORDER BY nombre
  `);
  return rows;
}

export async function getById(id) {
  const [[row]] = await pool.query(`
    SELECT id_proveedor, nombre, telefono, email, direccion, activo, created_at, updated_at
    FROM proveedor WHERE id_proveedor=?`, [Number(id)]
  );
  return row || null;
}

export async function create({ nombre, telefono, email, direccion }) {
  const [r] = await pool.query(`
    INSERT INTO proveedor (nombre, telefono, email, direccion, activo, created_at)
    VALUES (?, ?, ?, ?, 1, NOW())
  `, [nombre.trim(), telefono?.trim() || null, email?.trim() || null, direccion?.trim() || null]);
  return await getById(r.insertId);
}

export async function update(id, { nombre, telefono, email, direccion }) {
  const [r] = await pool.query(`
    UPDATE proveedor SET nombre=?, telefono=?, email=?, direccion=?, updated_at=NOW()
    WHERE id_proveedor=?
  `, [nombre.trim(), telefono?.trim() || null, email?.trim() || null, direccion?.trim() || null, Number(id)]);
  if (!r.affectedRows) return null;
  return await getById(id);
}

export async function setActive(id, active) {
  const [r] = await pool.query(`UPDATE proveedor SET activo=?, updated_at=NOW() WHERE id_proveedor=?`, [active?1:0, Number(id)]);
  return r.affectedRows === 1;
}
