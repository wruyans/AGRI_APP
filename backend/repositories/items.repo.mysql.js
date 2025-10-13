import { pool } from '../db/mysql.js';

export async function getAll() {
  const [rows] = await pool.query(
    'SELECT id, nombre FROM items ORDER BY id'
  );
  return rows;
}

export async function getById(id) {
  const [rows] = await pool.query(
    'SELECT id, nombre FROM items WHERE id = ?',
    [Number(id)]
  );
  return rows[0] || null;
}

export async function create(nombre) {
  const [result] = await pool.query(
    'INSERT INTO items (nombre) VALUES (?)',
    [nombre.trim()]
  );
  return { id: result.insertId, nombre: nombre.trim() };
}

export async function update(id, nombre) {
  const [result] = await pool.query(
    'UPDATE items SET nombre = ? WHERE id = ?',
    [nombre.trim(), Number(id)]
  );
  if (result.affectedRows === 0) return null;
  return { id: Number(id), nombre: nombre.trim() };
}

export async function remove(id) {
  const [result] = await pool.query(
    'DELETE FROM items WHERE id = ?',
    [Number(id)]
  );
  return result.affectedRows === 1;
}
