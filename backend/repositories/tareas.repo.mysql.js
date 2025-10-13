import { pool } from '../db/mysql.js';

export async function getAll(filters = {}) {
  const { assignedUserId = null, id_lote = null, id_siembra = null } = filters;

  const where = [];
  const params = [];

  if (assignedUserId) {
    where.push('EXISTS (SELECT 1 FROM asignacion_tarea a WHERE a.id_tarea = t.id_tarea AND a.id_usuario = ?)');
    params.push(Number(assignedUserId));
  }
  if (id_lote) {
    where.push('t.id_lote = ?');
    params.push(Number(id_lote));
  }
  if (id_siembra) {
    where.push('t.id_siembra = ?');
    params.push(Number(id_siembra));
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await pool.query(`
    SELECT t.id_tarea, t.titulo, t.descripcion, t.fecha_programada,
           t.id_tipo_tarea, tt.nombre AS tipo,
           t.id_estado_tarea, et.nombre AS estado,
           t.id_lote, l.nombre AS lote,
           t.id_siembra
    FROM tarea t
    LEFT JOIN tipo_tarea tt ON tt.id_tipo_tarea = t.id_tipo_tarea
    LEFT JOIN estado_tarea et ON et.id_estado_tarea = t.id_estado_tarea
    LEFT JOIN lote l ON l.id_lote = t.id_lote
    ${whereSql}
    ORDER BY t.id_tarea DESC
  `, params);

  return rows;
}

export async function getById(id_tarea) {
  const [[tarea]] = await pool.query(`
    SELECT t.*, tt.nombre AS tipo, et.nombre AS estado
    FROM tarea t
    LEFT JOIN tipo_tarea tt ON tt.id_tipo_tarea = t.id_tipo_tarea
    LEFT JOIN estado_tarea et ON et.id_estado_tarea = t.id_estado_tarea
    WHERE t.id_tarea = ?
  `, [Number(id_tarea)]);

  if (!tarea) return null;

  const [asignados] = await pool.query(`
    SELECT u.id_usuario, u.nombre, u.email
    FROM asignacion_tarea a
    JOIN usuario u ON u.id_usuario = a.id_usuario
    WHERE a.id_tarea = ?
  `, [Number(id_tarea)]);

  tarea.asignados = asignados;
  return tarea;
}

async function getEstadoIdPendiente() {
  const [[row]] = await pool.query(
    `SELECT id_estado_tarea FROM estado_tarea WHERE nombre='Pendiente' LIMIT 1`
  );
  return row?.id_estado_tarea || null;
}

export async function create({ titulo, descripcion, id_tipo_tarea, id_estado_tarea, fecha_programada, id_lote, id_siembra }) {
  const estadoId = id_estado_tarea || await getEstadoIdPendiente();
  const [ins] = await pool.query(`
    INSERT INTO tarea (titulo, descripcion, id_tipo_tarea, id_estado_tarea, fecha_programada, id_lote, id_siembra, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
  `, [
    titulo.trim(),
    descripcion?.trim() || null,
    Number(id_tipo_tarea),
    Number(estadoId),
    fecha_programada || null,
    id_lote ? Number(id_lote) : null,
    id_siembra ? Number(id_siembra) : null
  ]);
  return await getById(ins.insertId);
}

export async function assignUser(id_tarea, id_usuario) {
  await pool.query(
    `INSERT IGNORE INTO asignacion_tarea (id_tarea, id_usuario) VALUES (?, ?)`,
    [Number(id_tarea), Number(id_usuario)]
  );
  return await getById(id_tarea);
}

export async function isUserAssigned(id_tarea, id_usuario) {
  const [[row]] = await pool.query(
    `SELECT 1 AS ok FROM asignacion_tarea WHERE id_tarea=? AND id_usuario=?`,
    [Number(id_tarea), Number(id_usuario)]
  );
  return !!row;
}

export async function updateEstado(id_tarea, id_estado_tarea) {
  const [[estado]] = await pool.query(
    `SELECT nombre FROM estado_tarea WHERE id_estado_tarea=?`,
    [Number(id_estado_tarea)]
  );
  const nombre = estado?.nombre || '';

  if (nombre === 'En progreso') {
    await pool.query(
      `UPDATE tarea SET id_estado_tarea=?, fecha_inicio=COALESCE(fecha_inicio, NOW()), updated_at=NOW() WHERE id_tarea=?`,
      [Number(id_estado_tarea), Number(id_tarea)]
    );
  } else if (nombre === 'Completada') {
    await pool.query(
      `UPDATE tarea SET id_estado_tarea=?, fecha_fin=NOW(), updated_at=NOW() WHERE id_tarea=?`,
      [Number(id_estado_tarea), Number(id_tarea)]
    );
  } else {
    await pool.query(
      `UPDATE tarea SET id_estado_tarea=?, updated_at=NOW() WHERE id_tarea=?`,
      [Number(id_estado_tarea), Number(id_tarea)]
    );
  }
  return await getById(id_tarea);
}

export async function getMeta() {
  const [tipos]   = await pool.query(`SELECT id_tipo_tarea, nombre FROM tipo_tarea ORDER BY nombre`);
  const [estados] = await pool.query(`SELECT id_estado_tarea, nombre FROM estado_tarea ORDER BY id_estado_tarea`);
  const [operarios] = await pool.query(`
    SELECT u.id_usuario, u.nombre, u.email
    FROM usuario u
    JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
    JOIN rol r ON r.id_rol = ur.id_rol
    WHERE r.codigo='OPERARIO' AND u.activo=1
    ORDER BY u.nombre
  `);
  const [lotes] = await pool.query(`SELECT id_lote, nombre FROM lote WHERE activo=1 ORDER BY nombre`);
  const [siembras] = await pool.query(`
    SELECT s.id_siembra, s.id_lote, c.nombre AS cultivo, s.fecha_siembra
    FROM siembra s
    JOIN cultivo c ON c.id_cultivo = s.id_cultivo
    ORDER BY s.id_siembra DESC
  `);
  return { tipos, estados, operarios, lotes, siembras };
}
