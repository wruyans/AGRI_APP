// backend/repositories/lotes.repo.mysql.js
import { pool } from '../db/mysql.js';

export async function getAll() {
  const [rows] = await pool.query(`
    SELECT id_lote, nombre, ubicacion, area_m2, activo, created_at, updated_at
    FROM lote ORDER BY nombre
  `);
  return rows;
}

export async function getById(id) {
  const [[row]] = await pool.query(
    `SELECT id_lote, nombre, ubicacion, area_m2, activo, created_at, updated_at
     FROM lote WHERE id_lote=?`, [Number(id)]
  );
  return row || null;
}

export async function create({ nombre, ubicacion, area_m2 }) {
  const [r] = await pool.query(
    `INSERT INTO lote (nombre, ubicacion, area_m2, activo, created_at)
     VALUES (?, ?, ?, 1, NOW())`,
    [nombre.trim(), ubicacion?.trim() || null, area_m2 ? Number(area_m2) : null]
  );
  return await getById(r.insertId);
}

export async function update(id, { nombre, ubicacion, area_m2 }) {
  const [r] = await pool.query(
    `UPDATE lote SET nombre=?, ubicacion=?, area_m2=?, updated_at=NOW() WHERE id_lote=?`,
    [nombre.trim(), ubicacion?.trim() || null, area_m2 ? Number(area_m2) : null, Number(id)]
  );
  if (!r.affectedRows) return null;
  return await getById(id);
}

export async function setActive(id, active) {
  const [r] = await pool.query(
    `UPDATE lote SET activo=?, updated_at=NOW() WHERE id_lote=?`,
    [active ? 1 : 0, Number(id)]
  );
  return r.affectedRows === 1;
}

// ---------- helpers ----------
async function tableExists(name) {
  const [[row]] = await pool.query(
    `SELECT COUNT(*) AS n
       FROM information_schema.tables
      WHERE table_schema = DATABASE() AND table_name = ?`,
    [name]
  );
  return Number(row?.n || 0) > 0;
}

// ---------- seguimiento ----------
export async function seguimiento() {
  // base: lote + siembra activa (si existe) + progreso
  const [base] = await pool.query(`
    SELECT
      l.id_lote, l.nombre, l.ubicacion, l.area_m2, l.activo,
      s.id_siembra,
      c.nombre AS cultivo,
      COALESCE(s.variedad, c.variedad) AS variedad,
      DATE_FORMAT(s.fecha_siembra,'%Y-%m-%d') AS fecha_siembra,
      DATE_FORMAT(s.fecha_estimada_cosecha,'%Y-%m-%d') AS fecha_estimada_cosecha,
      DATE_FORMAT(s.fecha_cosecha_real,'%Y-%m-%d') AS fecha_cosecha_real,
      CASE WHEN s.id_siembra IS NULL THEN 0 ELSE
        LEAST(
          100,
          GREATEST(
            0,
            ROUND(
              100 * DATEDIFF(CURDATE(), s.fecha_siembra)
                / GREATEST(1, COALESCE(DATEDIFF(s.fecha_estimada_cosecha,s.fecha_siembra), c.ciclo_dias, 80))
            )
          )
        )
      END AS progreso
    FROM lote l
    LEFT JOIN siembra s ON s.id_lote=l.id_lote AND s.fecha_cosecha_real IS NULL
    LEFT JOIN cultivo c ON c.id_cultivo=s.id_cultivo
    ORDER BY l.nombre
  `);

  // opcionales
  const hasTarea     = await tableExists('tarea');
  const hasEstado    = await tableExists('estado_tarea');
  const hasIncid     = await tableExists('incidencia');
  const hasMovInv    = await tableExists('movimiento_inventario') || await tableExists('movimiento');

  for (const r of base) {
    // tareas
    if (hasTarea && hasEstado) {
      const [[t]] = await pool.query(`
        SELECT
          SUM(e.nombre='En progreso')                 AS en_progreso,
          SUM(e.nombre='Completada')                  AS completadas,
          SUM(e.nombre<>'Completada')                 AS abiertas
        FROM tarea t
        JOIN estado_tarea e ON e.id_estado_tarea = t.id_estado_tarea
        WHERE t.id_lote = ?`, [r.id_lote]);
      r.tareas = {
        abiertas: Number(t?.abiertas || 0),
        en_progreso: Number(t?.en_progreso || 0),
        completadas: Number(t?.completadas || 0),
      };
    } else {
      r.tareas = { abiertas:0, en_progreso:0, completadas:0 };
    }

    // incidencias
    if (hasIncid) {
      const [[i]] = await pool.query(
        `SELECT COUNT(*) AS n FROM incidencia WHERE id_lote=?`,
        [r.id_lote]
      );
      r.incidencias = Number(i?.n || 0);
    } else {
      r.incidencias = 0;
    }

    // consumos reales (SAL_CONSUMO)
    r.consumos = { cantidad: 0, costo_total: 0 };
    if (hasMovInv) {
      // detecta tabla
      const movTable = (await tableExists('movimiento_inventario')) ? 'movimiento_inventario' : 'movimiento';
      // por lote
      const [[m1]] = await pool.query(`
        SELECT COALESCE(SUM(cantidad),0) AS cant, COALESCE(SUM(costo_total),0) AS cost
          FROM ${movTable}
         WHERE tipo='SAL_CONSUMO' AND id_lote=?`,
        [r.id_lote]
      );
      let cant = Number(m1?.cant || 0);
      let cost = Number(m1?.cost || 0);
      // por siembra activa (si aplica)
      if (r.id_siembra) {
        const [[m2]] = await pool.query(`
          SELECT COALESCE(SUM(cantidad),0) AS cant, COALESCE(SUM(costo_total),0) AS cost
            FROM ${movTable}
           WHERE tipo='SAL_CONSUMO' AND id_siembra=?`,
          [r.id_siembra]
        );
        cant += Number(m2?.cant || 0);
        cost += Number(m2?.cost || 0);
      }
      r.consumos = { cantidad: cant, costo_total: cost };
    }
  }

  return base;
}

// ---------- historial ----------
export async function historial(id_lote) {
  const id = Number(id_lote);

  const lote = await getById(id);
  if (!lote) throw Object.assign(new Error('Lote no encontrado'), { status: 404 });

  // siembra activa y última siembra
  const [[act]] = await pool.query(`
    SELECT s.id_siembra,
           c.nombre AS cultivo,
           COALESCE(s.variedad,c.variedad) AS variedad,
           DATE_FORMAT(s.fecha_siembra,'%Y-%m-%d')          AS fecha_siembra,
           DATE_FORMAT(s.fecha_estimada_cosecha,'%Y-%m-%d') AS fecha_estimada_cosecha
      FROM siembra s
      JOIN cultivo c ON c.id_cultivo=s.id_cultivo
     WHERE s.id_lote=? AND s.fecha_cosecha_real IS NULL
     ORDER BY s.id_siembra DESC LIMIT 1`, [id]);

  const [[ultima]] = await pool.query(`
    SELECT s.id_siembra,
           DATE_FORMAT(s.fecha_siembra,'%Y-%m-%d')      AS fecha_siembra,
           DATE_FORMAT(s.fecha_cosecha_real,'%Y-%m-%d') AS fecha_cosecha_real
      FROM siembra s
     WHERE s.id_lote=? 
     ORDER BY s.id_siembra DESC LIMIT 1`, [id]);

  // detectar tablas opcionales
  const hasTarea  = await tableExists('tarea');
  const hasEstado = await tableExists('estado_tarea');
  const hasTipoT  = await tableExists('tipo_tarea');
  const hasIncid  = await tableExists('incidencia');
  const hasMovInv = await tableExists('movimiento_inventario') || await tableExists('movimiento');

  // tareas
  let tareas = [];
  if (hasTarea) {
    const joinE = hasEstado ? 'JOIN estado_tarea e ON e.id_estado_tarea=t.id_estado_tarea' : '';
    const joinT = hasTipoT  ? 'LEFT JOIN tipo_tarea  tt ON tt.id_tipo_tarea=t.id_tipo_tarea' : '';
    const [rows] = await pool.query(`
      SELECT t.id_tarea,
             t.titulo,
             ${hasTipoT  ? 'tt.nombre AS tipo,'   : `'` + `Tarea` + `' AS tipo,`}
             ${hasEstado ? 'e.nombre AS estado,' : 'NULL AS estado,'}
             DATE_FORMAT(COALESCE(t.fecha_programada, t.created_at), '%Y-%m-%d %H:%i') AS fecha
        FROM tarea t
        ${joinT}
        ${joinE}
       WHERE t.id_lote=?
       ORDER BY COALESCE(t.fecha_programada, t.created_at) DESC, t.id_tarea DESC`, [id]);
    tareas = rows;
  }

  // incidencias
  let incidencias = [];
  if (hasIncid) {
    const [rows] = await pool.query(`
      SELECT i.id_incidencia, i.tipo, i.severidad, i.descripcion,
             DATE_FORMAT(COALESCE(i.fecha, i.created_at), '%Y-%m-%d %H:%i') AS fecha
        FROM incidencia i
       WHERE i.id_lote=?
       ORDER BY COALESCE(i.fecha, i.created_at) DESC, i.id_incidencia DESC`, [id]);
    incidencias = rows;
  }

  // consumos
  let consumos = [];
  if (hasMovInv) {
    const movTable = (await tableExists('movimiento_inventario')) ? 'movimiento_inventario' : 'movimiento';
    const [rows] = await pool.query(`
      SELECT
        ${movTable}.id_movimiento   AS id_movimiento,
        ${movTable}.id_insumo       AS id_insumo,
        COALESCE(i.nombre, CONCAT('Insumo #', ${movTable}.id_insumo)) AS insumo,
        ${movTable}.cantidad        AS cantidad,
        ${movTable}.costo_total     AS costo_total,
        DATE_FORMAT(COALESCE(${movTable}.fecha, ${movTable}.created_at), '%Y-%m-%d %H:%i') AS fecha
      FROM ${movTable}
      LEFT JOIN insumo i ON i.id_insumo = ${movTable}.id_insumo
      WHERE ${movTable}.tipo='SAL_CONSUMO'
        AND ( ${movTable}.id_lote=? ${act ? ' OR ' + movTable + '.id_siembra=' + Number(act.id_siembra) : ''} )
      ORDER BY COALESCE(${movTable}.fecha, ${movTable}.created_at) DESC, ${movTable}.id_movimiento DESC
    `, [id]);
    consumos = rows;
  }

  // resumen simple
  const resumen = {
    tareas: tareas.length,
    incidencias: incidencias.length,
    consumos_registros: consumos.length,
  };

  return {
    lote,
    siembra_activa: act || null,
    ultima_siembra: ultima || null,
    resumen,
    tareas,
    incidencias,
    consumos
  };
}
