import { pool } from '../db/mysql.js';

async function getTipoNombre(id_tipo_movimiento) {
  const [[row]] = await pool.query(`SELECT nombre FROM tipo_movimiento_insumo WHERE id_tipo_movimiento=?`, [Number(id_tipo_movimiento)]);
  return row?.nombre || null;
}

export async function getMeta() {
  const [tipos] = await pool.query(`SELECT id_tipo_movimiento, nombre FROM tipo_movimiento_insumo ORDER BY id_tipo_movimiento`);
  const [insumos] = await pool.query(`SELECT id_insumo, nombre FROM insumo WHERE activo=1 ORDER BY nombre`);
  const [lotes] = await pool.query(`SELECT id_lote, nombre FROM lote WHERE activo=1 ORDER BY nombre`);
  const [siembras] = await pool.query(`
    SELECT s.id_siembra, s.id_lote, c.nombre AS cultivo, s.fecha_siembra
    FROM siembra s
    JOIN cultivo c ON c.id_cultivo = s.id_cultivo
    ORDER BY s.id_siembra DESC
  `);
  return { tipos, insumos, lotes, siembras };
}

export async function listRecent(limit = 50) {
  const [rows] = await pool.query(`
    SELECT m.id_movimiento_insumo, m.fecha, m.cantidad, m.costo_unitario, m.nota,
           i.id_insumo, i.nombre AS insumo,
           t.id_tipo_movimiento, t.nombre AS tipo,
           u.id_usuario, u.email AS usuario
    FROM movimiento_insumo m
    JOIN insumo i ON i.id_insumo = m.id_insumo
    JOIN tipo_movimiento_insumo t ON t.id_tipo_movimiento = m.id_tipo_movimiento
    JOIN usuario u ON u.id_usuario = m.id_usuario
    ORDER BY m.id_movimiento_insumo DESC
    LIMIT ?
  `, [Number(limit)]);
  return rows;
}

export async function crearMovimiento({
  id_insumo,
  id_tipo_movimiento,
  cantidad,
  costo_unitario = null,
  id_lote = null,
  id_siembra = null,
  id_tarea = null,
  nota = null,
  id_usuario
}) {
  if (!id_insumo || !id_tipo_movimiento || !cantidad) {
    const err = new Error('id_insumo, id_tipo_movimiento y cantidad son obligatorios');
    err.status = 400; throw err;
  }

  const tipoNombre = await getTipoNombre(id_tipo_movimiento);
  if (!tipoNombre) { const e = new Error('Tipo de movimiento inválido'); e.status = 400; throw e; }

  const qty = Number(cantidad);
  if (!Number.isFinite(qty) || qty === 0) { const e = new Error('cantidad debe ser número distinto de 0'); e.status = 400; throw e; }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Inserta movimiento
    const [ins] = await conn.query(`
      INSERT INTO movimiento_insumo
      (id_insumo, id_usuario, id_tipo_movimiento, cantidad, costo_unitario, id_lote, id_siembra, id_tarea, fecha, nota)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?)
    `, [
      Number(id_insumo),
      Number(id_usuario),
      Number(id_tipo_movimiento),
      qty,
      costo_unitario != null ? Number(costo_unitario) : null,
      id_lote ? Number(id_lote) : null,
      id_siembra ? Number(id_siembra) : null,
      id_tarea ? Number(id_tarea) : null,
      nota?.trim() || null
    ]);

    // Actualiza stock
    let delta = 0;
    if (tipoNombre === 'ENTRADA') delta = Math.abs(qty);
    else if (tipoNombre === 'SALIDA') delta = -Math.abs(qty);
    else if (tipoNombre === 'AJUSTE') delta = qty; // puede ser +/-
    else { const e = new Error('Tipo de movimiento no soportado'); e.status = 400; throw e; }

    // Chequeo de stock no negativo (opcional, puedes quitar si permites negativos)
    const [[cur]] = await conn.query(`SELECT stock_actual FROM insumo WHERE id_insumo=? FOR UPDATE`, [Number(id_insumo)]);
    if (!cur) { const e = new Error('Insumo no existe'); e.status = 404; throw e; }
    const nuevo = Number(cur.stock_actual) + delta;
    if (nuevo < 0) { const e = new Error('Stock insuficiente'); e.status = 409; throw e; }

    await conn.query(`UPDATE insumo SET stock_actual=?, updated_at=NOW() WHERE id_insumo=?`, [nuevo, Number(id_insumo)]);

    await conn.commit();
    return { id_movimiento: ins.insertId, nuevo_stock: nuevo, tipo: tipoNombre };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
