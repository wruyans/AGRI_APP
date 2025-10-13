import { pool } from '../db/mysql.js';

export async function listByProveedor(id_proveedor) {
  const [rows] = await pool.query(`
    SELECT pi.id_proveedor_insumo, pi.id_insumo, i.nombre AS insumo,
           pi.precio_unitario, pi.tiempo_entrega_dias
    FROM proveedor_insumo pi
    JOIN insumo i ON i.id_insumo = pi.id_insumo
    WHERE pi.id_proveedor=?
    ORDER BY i.nombre
  `, [Number(id_proveedor)]);
  return rows;
}

export async function upsert({ id_proveedor, id_insumo, precio_unitario, tiempo_entrega_dias }) {
  await pool.query(`
    INSERT INTO proveedor_insumo (id_proveedor, id_insumo, precio_unitario, tiempo_entrega_dias)
    VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE precio_unitario=VALUES(precio_unitario), tiempo_entrega_dias=VALUES(tiempo_entrega_dias)
  `, [Number(id_proveedor), Number(id_insumo), Number(precio_unitario), tiempo_entrega_dias ? Number(tiempo_entrega_dias) : null]);
  return true;
}

export async function remove(id_proveedor, id_insumo) {
  const [r] = await pool.query(`DELETE FROM proveedor_insumo WHERE id_proveedor=? AND id_insumo=?`, [Number(id_proveedor), Number(id_insumo)]);
  return r.affectedRows === 1;
}

export async function metaInsumosActivos() {
  const [insumos] = await pool.query(`SELECT id_insumo, nombre FROM insumo WHERE activo=1 ORDER BY nombre`);
  return { insumos };
}
