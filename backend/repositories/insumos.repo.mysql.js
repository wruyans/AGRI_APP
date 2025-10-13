import { pool } from '../db/mysql.js';

export async function getMeta() {
  const [categorias] = await pool.query(`SELECT id_categoria_insumo, nombre FROM categoria_insumo ORDER BY nombre`);
  const [unidades]   = await pool.query(`SELECT id_unidad_medida, nombre, simbolo FROM unidad_medida ORDER BY nombre`);
  return { categorias, unidades };
}

export async function getAll() {
  const [rows] = await pool.query(`
    SELECT i.id_insumo, i.nombre, i.descripcion, i.stock_actual, i.stock_minimo,
           i.costo_promedio, i.activo,
           c.id_categoria_insumo, c.nombre AS categoria,
           u.id_unidad_medida, u.nombre AS unidad, u.simbolo
    FROM insumo i
    JOIN categoria_insumo c ON c.id_categoria_insumo = i.id_categoria_insumo
    JOIN unidad_medida u    ON u.id_unidad_medida    = i.id_unidad_medida
    ORDER BY i.nombre
  `);
  return rows;
}

export async function getById(id) {
  const [[row]] = await pool.query(`
    SELECT i.*, c.nombre AS categoria, u.nombre AS unidad, u.simbolo
    FROM insumo i
    JOIN categoria_insumo c ON c.id_categoria_insumo = i.id_categoria_insumo
    JOIN unidad_medida u    ON u.id_unidad_medida    = i.id_unidad_medida
    WHERE i.id_insumo = ?`, [Number(id)]
  );
  return row || null;
}

export async function create({ id_categoria_insumo, id_unidad_medida, nombre, descripcion, stock_minimo, costo_promedio }) {
  const [r] = await pool.query(`
    INSERT INTO insumo (id_categoria_insumo, id_unidad_medida, nombre, descripcion, stock_minimo, costo_promedio, stock_actual, activo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, 1, NOW())
  `, [
    Number(id_categoria_insumo),
    Number(id_unidad_medida),
    nombre.trim(),
    descripcion?.trim() || null,
    stock_minimo ? Number(stock_minimo) : 0,
    costo_promedio ? Number(costo_promedio) : 0
  ]);
  return await getById(r.insertId);
}

export async function update(id, { id_categoria_insumo, id_unidad_medida, nombre, descripcion, stock_minimo, costo_promedio }) {
  const [r] = await pool.query(`
    UPDATE insumo
    SET id_categoria_insumo=?, id_unidad_medida=?, nombre=?, descripcion=?, stock_minimo=?, costo_promedio=?, updated_at=NOW()
    WHERE id_insumo=?
  `, [
    Number(id_categoria_insumo),
    Number(id_unidad_medida),
    nombre.trim(),
    descripcion?.trim() || null,
    stock_minimo ? Number(stock_minimo) : 0,
    costo_promedio ? Number(costo_promedio) : 0,
    Number(id)
  ]);
  if (!r.affectedRows) return null;
  return await getById(id);
}

export async function setActive(id, active) {
  const [r] = await pool.query(`UPDATE insumo SET activo=?, updated_at=NOW() WHERE id_insumo=?`, [active ? 1 : 0, Number(id)]);
  return r.affectedRows === 1;
}
