// backend/repositories/incidencias.repo.mysql.js
import { pool } from '../db/mysql.js';

/**
 * Normaliza severidad a los 3 valores admitidos por UI.
 */
function normSeveridad(s) {
  const v = String(s || '').toLowerCase();
  return v === 'baja' || v === 'alta' ? v : 'media';
}

/**
 * Listar incidencias con filtros opcionales.
 * Filtros soportados: { estado, id_lote, id_tipo_incidencia, severidad, q }
 * - estado: 'abierta' | 'cerrada'
 * - severidad: 'baja' | 'media' | 'alta'
 * - q: texto que busca en título o descripción
 */
export async function list({
  estado = null,
  id_lote = null,
  id_tipo_incidencia = null,
  severidad = null,
  q = null,
} = {}) {
  const where = [];
  const params = [];

  if (estado) {
    where.push('i.estado = ?');
    params.push(String(estado));
  }
  if (id_lote) {
    where.push('i.id_lote = ?');
    params.push(Number(id_lote));
  }
  if (id_tipo_incidencia) {
    where.push('i.id_tipo_incidencia = ?');
    params.push(Number(id_tipo_incidencia));
  }
  if (severidad) {
    where.push('i.severidad = ?');
    params.push(String(severidad));
  }
  if (q && String(q).trim()) {
    where.push('(i.titulo LIKE ? OR i.descripcion LIKE ?)');
    const like = `%${String(q).trim()}%`;
    params.push(like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `
    SELECT
      i.id_incidencia,
      i.id_lote,
      i.id_tarea,
      i.id_siembra,
      i.id_tipo_incidencia,
      ti.nombre             AS tipo_nombre,
      i.titulo,
      i.descripcion,
      i.severidad,
      i.ubicacion_lote,
      i.estado,
      i.fecha_reporte,
      i.created_at,
      i.updated_at,
      i.id_reportante
    FROM incidencia i
    LEFT JOIN tipo_incidencia ti ON ti.id_tipo_incidencia = i.id_tipo_incidencia
    ${whereSql}
    ORDER BY i.fecha_reporte DESC
    `,
    params
  );

  return rows;
}

export async function getTipos() {
  const [rows] = await pool.query(
    `SELECT id_tipo_incidencia, nombre, descripcion
     FROM tipo_incidencia
     ORDER BY nombre ASC`
  );
  return rows;
}

/**
 * Crea (reporta) una incidencia.
 * Requiere: id_tipo_incidencia, id_lote, id_reportante
 * Opcionales: id_tarea, id_siembra, titulo, descripcion, severidad, ubicacion_lote
 * - estado se fija en 'abierta'
 * - fecha_reporte = NOW()
 */
export async function create({
  id_tipo_incidencia,
  id_lote,
  id_tarea = null,
  id_siembra = null,
  titulo = null,
  descripcion = null,
  severidad = 'media',
  ubicacion_lote = null,
  id_reportante,
}) {
  if (!id_tipo_incidencia || !id_lote || !id_reportante) {
    throw new Error('id_tipo_incidencia, id_lote e id_reportante son obligatorios');
  }

  const sev = normSeveridad(severidad);

  const [result] = await pool.query(
    `
    INSERT INTO incidencia
      (id_tipo_incidencia, id_lote, id_tarea, id_siembra, titulo, descripcion,
       severidad, ubicacion_lote, estado, fecha_reporte, id_reportante,
       created_at, updated_at)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, 'abierta', NOW(), ?, NOW(), NOW())
    `,
    [
      Number(id_tipo_incidencia),
      Number(id_lote),
      id_tarea ? Number(id_tarea) : null,
      id_siembra ? Number(id_siembra) : null,
      titulo ?? null,
      descripcion ?? null,
      sev,
      ubicacion_lote ?? null,
      Number(id_reportante),
    ]
  );

  return { id_incidencia: result.insertId };
}

/**
 * Obtiene una incidencia por id.
 */
export async function getById(id_incidencia) {
  const [rows] = await pool.query(
    `
    SELECT
      i.id_incidencia,
      i.id_lote,
      i.id_tarea,
      i.id_siembra,
      i.id_tipo_incidencia,
      ti.nombre AS tipo_nombre,
      i.titulo,
      i.descripcion,
      i.severidad,
      i.ubicacion_lote,
      i.estado,
      i.fecha_reporte,
      i.created_at,
      i.updated_at,
      i.id_reportante
    FROM incidencia i
    LEFT JOIN tipo_incidencia ti ON ti.id_tipo_incidencia = i.id_tipo_incidencia
    WHERE i.id_incidencia = ?
    LIMIT 1
    `,
    [Number(id_incidencia)]
  );
  return rows[0] || null;
}

// Cambiar estado de una incidencia: 'abierta' | 'cerrada'
export async function updateEstado(id_incidencia, estado) {
  if (!['abierta', 'cerrada'].includes(estado)) {
    throw new Error("Estado inválido. Usa 'abierta' o 'cerrada'.");
  }
  const [result] = await pool.query(
    `UPDATE incidencia
       SET estado = ?, updated_at = NOW()
     WHERE id_incidencia = ?`,
    [estado, id_incidencia]
  );
  return result.affectedRows > 0;
}

