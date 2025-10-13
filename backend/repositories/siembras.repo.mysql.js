// backend/repositories/siembras.repo.mysql.js
import { pool } from '../db/mysql.js';

/** ============ META ============ */
export async function getMeta() {
  const [cultivos] = await pool.query(
    `SELECT id_cultivo, nombre, variedad, ciclo_dias
       FROM cultivo
      WHERE nombre IN ('Girasol','Crisantemo') OR 1=1
   ORDER BY nombre, variedad`
  );

  const [lotesDisponibles] = await pool.query(
    `SELECT l.id_lote, l.nombre, l.ubicacion
       FROM lote l
  LEFT JOIN siembra s
         ON s.id_lote = l.id_lote AND s.fecha_cosecha_real IS NULL
      WHERE l.activo=1 AND s.id_siembra IS NULL
   ORDER BY l.nombre`
  );

  const [operarios] = await pool.query(
    `SELECT u.id_usuario, u.nombre, u.email
       FROM usuario u
       JOIN usuario_rol ur ON ur.id_usuario = u.id_usuario
       JOIN rol r ON r.id_rol = ur.id_rol
      WHERE u.activo=1 AND r.codigo='OPERARIO'
   GROUP BY u.id_usuario
   ORDER BY u.nombre`
  );

  const [insumos] = await pool.query(
    `SELECT i.id_insumo, i.nombre, um.id_unidad_medida, um.simbolo
       FROM insumo i
       JOIN unidad_medida um ON um.id_unidad_medida = i.id_unidad_medida
      WHERE i.activo=1
   ORDER BY i.nombre`
  );

  return { cultivos, lotesDisponibles, operarios, insumos };
}

/** ============ LISTADO ============ 
 * Filtros:
 *  - id_lote
 *  - estado: 'activas' | 'finalizadas' | 'todas'
 *  - mine: true -> solo mis siembras (JOIN a siembra_operario)
 *  - currentUserId: para exponer mi_lider/mi_estado/mi_fecha_*
 */
export async function list({ id_lote = null, estado = null, mine = false, currentUserId = null } = {}) {
  const where = [];
  const params = [];

  if (id_lote) { where.push('s.id_lote = ?'); params.push(Number(id_lote)); }
  if (estado === 'activas') where.push('s.fecha_cosecha_real IS NULL');
  else if (estado === 'finalizadas') where.push('s.fecha_cosecha_real IS NOT NULL');

  // JOIN y columnas solo si se pide "mis siembras"
  let joinMine = '';
  let selectMine = `
    , NULL AS mi_lider
    , NULL AS mi_estado
    , NULL AS mi_fecha_inicio
    , NULL AS mi_fecha_fin
  `;
  if (mine && currentUserId) {
    joinMine = 'JOIN siembra_operario soMine ON soMine.id_siembra=s.id_siembra AND soMine.id_usuario=?';
    params.push(Number(currentUserId));
    selectMine = `
      , soMine.lider  AS mi_lider
      , soMine.estado AS mi_estado
      , DATE_FORMAT(soMine.fecha_inicio, '%Y-%m-%d %H:%i') AS mi_fecha_inicio
      , DATE_FORMAT(soMine.fecha_fin,    '%Y-%m-%d %H:%i') AS mi_fecha_fin
    `;
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `
    SELECT
      s.id_siembra,
      s.id_lote,
      l.nombre AS lote,
      c.nombre AS cultivo,
      COALESCE(s.variedad, c.variedad) AS variedad,
      DATE_FORMAT(s.fecha_siembra, '%Y-%m-%d')          AS fecha_siembra,
      DATE_FORMAT(s.fecha_estimada_cosecha, '%Y-%m-%d') AS fecha_estimada_cosecha,
      DATE_FORMAT(s.fecha_cosecha_real, '%Y-%m-%d')     AS fecha_cosecha_real,
      LEAST(
        100,
        GREATEST(
          0,
          ROUND(
            100 * DATEDIFF(CURDATE(), s.fecha_siembra)
              / GREATEST(
                  1,
                  COALESCE(DATEDIFF(s.fecha_estimada_cosecha, s.fecha_siembra), c.ciclo_dias, 80)
                )
          )
        )
      ) AS progreso,
      (s.fecha_cosecha_real IS NULL) AS activa
      ${selectMine}
    FROM siembra s
    JOIN lote    l ON l.id_lote    = s.id_lote
    JOIN cultivo c ON c.id_cultivo = s.id_cultivo
    ${joinMine}
    ${whereSql}
    ORDER BY s.id_siembra DESC
    `,
    params
  );

  return rows;
}

/** ============ DETALLE ============ 
 * Devuelve: info siembra + observaciones, operarios (con líder/tiempos),
 * insumos_plan (nombre/UM), mi_asignacion y resumen por estados/tiempos.
 */
export async function getDetail(id_siembra, currentUserId = null) {
  const [[s]] = await pool.query(
    `SELECT
        s.id_siembra, s.id_lote, l.nombre AS lote,
        s.id_cultivo, c.nombre AS cultivo,
        COALESCE(s.variedad, c.variedad) AS variedad,
        DATE_FORMAT(s.fecha_siembra, '%Y-%m-%d')          AS fecha_siembra,
        DATE_FORMAT(s.fecha_estimada_cosecha, '%Y-%m-%d') AS fecha_estimada_cosecha,
        DATE_FORMAT(s.fecha_cosecha_real, '%Y-%m-%d')     AS fecha_cosecha_real,
        s.observaciones
     FROM siembra s
     JOIN lote    l ON l.id_lote    = s.id_lote
     JOIN cultivo c ON c.id_cultivo = s.id_cultivo
    WHERE s.id_siembra=?`,
    [Number(id_siembra)]
  );
  if (!s) return null;

  const [operarios] = await pool.query(
    `SELECT
        so.id_usuario, u.nombre, u.email,
        so.lider,
        so.estado,
        DATE_FORMAT(so.fecha_inicio, '%Y-%m-%d %H:%i') AS fecha_inicio,
        DATE_FORMAT(so.fecha_fin,    '%Y-%m-%d %H:%i') AS fecha_fin,
        CASE
          WHEN so.fecha_inicio IS NOT NULL AND so.fecha_fin IS NOT NULL
          THEN TIMESTAMPDIFF(MINUTE, so.fecha_inicio, so.fecha_fin)
          ELSE NULL
        END AS minutos
     FROM siembra_operario so
     JOIN usuario u ON u.id_usuario = so.id_usuario
    WHERE so.id_siembra=?
    ORDER BY so.lider DESC, u.nombre`,
    [Number(id_siembra)]
  );

  const [insumos_plan] = await pool.query(
    `SELECT
        sip.id_insumo, i.nombre, sip.cantidad,
        COALESCE(um.simbolo, '') AS simbolo,
        sip.nota
     FROM siembra_insumo_plan sip
     JOIN insumo i       ON i.id_insumo       = sip.id_insumo
LEFT JOIN unidad_medida um ON um.id_unidad_medida = sip.id_unidad_medida
    WHERE sip.id_siembra=? 
    ORDER BY i.nombre`,
    [Number(id_siembra)]
  );

  // mi asignación (si aplica)
  let mi_asignacion = null;
  if (currentUserId) {
    const [[me]] = await pool.query(
      `SELECT
          lider,
          estado,
          DATE_FORMAT(fecha_inicio, '%Y-%m-%d %H:%i') AS fecha_inicio,
          DATE_FORMAT(fecha_fin,    '%Y-%m-%d %H:%i') AS fecha_fin,
          CASE
            WHEN fecha_inicio IS NOT NULL AND fecha_fin IS NOT NULL
            THEN TIMESTAMPDIFF(MINUTE, fecha_inicio, fecha_fin)
            ELSE NULL
          END AS minutos
       FROM siembra_operario
      WHERE id_siembra=? AND id_usuario=?`,
      [Number(id_siembra), Number(currentUserId)]
    );
    if (me) mi_asignacion = me;
  }

  // compañeros (excluye currentUserId)
  const companeros = currentUserId
    ? operarios.filter(o => o.id_usuario !== Number(currentUserId))
              .map(o => ({ id_usuario:o.id_usuario, nombre:o.nombre, email:o.email, lider:o.lider }))
    : operarios.map(o => ({ id_usuario:o.id_usuario, nombre:o.nombre, email:o.email, lider:o.lider }));

  // resumen por estados/tiempos
  const resumen = operarios.reduce((acc, o) => {
    acc.pendientes += o.estado === 'pendiente' ? 1 : 0;
    acc.en_progreso += o.estado === 'en_progreso' ? 1 : 0;
    acc.completadas += o.estado === 'completada' ? 1 : 0;
    acc.total_minutos += Number(o.minutos || 0);
    return acc;
  }, { pendientes:0, en_progreso:0, completadas:0, total_minutos:0 });
  resumen.total_horas = +(resumen.total_minutos / 60).toFixed(2);

  const leader = operarios.find(o => o.lider === 1) || null;

  return { ...s, operarios, leader, insumos_plan, mi_asignacion, companeros, resumen };
}

/** ============ HELPERS ============ */
async function calcEstimado(fecha_siembra, id_cultivo) {
  const [[c]] = await pool.query(
    `SELECT COALESCE(ciclo_dias,80) AS d FROM cultivo WHERE id_cultivo=?`,
    [Number(id_cultivo)]
  );
  const d = Number(c?.d || 80);
  const [[calc]] = await pool.query(`SELECT DATE_ADD(?, INTERVAL ? DAY) AS f`, [fecha_siembra, d]);
  return (calc.f?.toISOString?.().slice(0,10)) || calc.f; // YYYY-MM-DD
}

/** ============ CREAR ============ */
export async function createWithExtras({
  id_lote, nuevo_lote,
  id_cultivo, variedad, fecha_siembra, fecha_estimada_cosecha, observaciones,
  operarios = [],
  insumos_plan = [],
  leaderId = null
}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1) lote (crear si hace falta)
    let loteId = id_lote ? Number(id_lote) : null;
    if (!loteId && nuevo_lote) {
      const { nombre, ubicacion, area_m2 } = nuevo_lote;
      const [rL] = await conn.query(
        `INSERT INTO lote (nombre, ubicacion, area_m2, activo, created_at)
         VALUES (?, ?, ?, 1, NOW())`,
        [ (nombre && String(nombre).trim()) || null, ubicacion?.trim() || null, area_m2 ? Number(area_m2) : null ]
      );
      loteId = rL.insertId;
      if (!nombre || !String(nombre).trim()) {
        await conn.query(`UPDATE lote SET nombre=? WHERE id_lote=?`, [`Lote ${loteId}`, loteId]);
      }
    }
    if (!loteId) throw Object.assign(new Error('Debes seleccionar un lote o crear uno nuevo'), { status: 400 });

    // 2) validar libre
    const [[busy]] = await conn.query(
      `SELECT 1 FROM siembra WHERE id_lote=? AND fecha_cosecha_real IS NULL LIMIT 1`,
      [loteId]
    );
    if (busy) throw Object.assign(new Error('El lote ya tiene una siembra activa. Cosecha o elige otro lote.'), { status: 409 });

    // 3) estimada
    const estimada = fecha_estimada_cosecha || await calcEstimado(fecha_siembra, id_cultivo);

    // 4) siembra
    const [rS] = await conn.query(
      `INSERT INTO siembra
        (id_lote, id_cultivo, variedad, fecha_siembra, fecha_estimada_cosecha, observaciones, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [loteId, Number(id_cultivo), variedad?.trim() || null, fecha_siembra, estimada, observaciones?.trim() || null]
    );
    const siembraId = rS.insertId;

    // 5) operarios (con líder)
    if (Array.isArray(operarios) && operarios.length) {
      const values = operarios
        .map(idu => [siembraId, Number(idu), Number(idu) === Number(leaderId) ? 1 : 0, 'pendiente', null, null])
        .filter(v => v[1] > 0);
      if (values.length) {
        await conn.query(
          `INSERT INTO siembra_operario (id_siembra, id_usuario, lider, estado, fecha_inicio, fecha_fin)
           VALUES ?
           ON DUPLICATE KEY UPDATE lider=VALUES(lider), estado=VALUES(estado)`,
          [values]
        );
      }
    }

    // 6) plan de insumos
    if (Array.isArray(insumos_plan) && insumos_plan.length) {
      for (const i of insumos_plan) {
        if (!i?.id_insumo || !i?.cantidad) continue;
        await conn.query(
          `INSERT INTO siembra_insumo_plan (id_siembra, id_insumo, id_unidad_medida, cantidad, nota)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             cantidad=VALUES(cantidad),
             id_unidad_medida=VALUES(id_unidad_medida),
             nota=VALUES(nota)`,
          [
            siembraId,
            Number(i.id_insumo),
            i.id_unidad_medida ? Number(i.id_unidad_medida) : null,
            Number(i.cantidad),
            i.nota?.trim() || null
          ]
        );
      }
    }

    await conn.commit();
    return { id_siembra: siembraId, id_lote: loteId, fecha_estimada_cosecha: estimada };
  } catch (e) {
    await conn.rollback();
    if (e?.status) throw e;
    throw e;
  } finally {
    conn.release();
  }
}

/** ============ REASIGNAR OPERARIOS ============ */
export async function replaceOperarios(id_siembra, operarios = [], leaderId = null) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`DELETE FROM siembra_operario WHERE id_siembra=?`, [Number(id_siembra)]);
    if (operarios.length) {
      const values = operarios
        .map(idu => [Number(id_siembra), Number(idu), Number(idu) === Number(leaderId) ? 1 : 0, 'pendiente', null, null])
        .filter(v => v[1] > 0);
      await conn.query(
        `INSERT INTO siembra_operario (id_siembra, id_usuario, lider, estado, fecha_inicio, fecha_fin)
         VALUES ?`,
        [values]
      );
    }
    await conn.commit();
    return true;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

/** ============ ESTADO DE UN OPERARIO ============ */
export async function updateEstadoOperario(id_siembra, id_usuario, estado) {
  const allowed = new Set(['pendiente','en_progreso','completada']);
  if (!allowed.has(estado)) throw Object.assign(new Error('Estado inválido'), { status: 400 });

  const [[row]] = await pool.query(
    `SELECT estado, fecha_inicio, fecha_fin
       FROM siembra_operario
      WHERE id_siembra=? AND id_usuario=?`,
    [Number(id_siembra), Number(id_usuario)]
  );
  if (!row) return null;

  let fecha_inicio = row.fecha_inicio;
  let fecha_fin    = row.fecha_fin;

  if (estado === 'en_progreso' && !fecha_inicio) fecha_inicio = new Date();
  if (estado === 'completada') {
    if (!fecha_inicio) fecha_inicio = new Date();
    fecha_fin = new Date();
  }
  if (estado === 'pendiente') { fecha_inicio = null; fecha_fin = null; }

  const [r] = await pool.query(
    `UPDATE siembra_operario
        SET estado=?, fecha_inicio=?, fecha_fin=?
      WHERE id_siembra=? AND id_usuario=?`,
    [estado, fecha_inicio, fecha_fin, Number(id_siembra), Number(id_usuario)]
  );
  return r.affectedRows === 1;
}

/** ============ COSECHAR ============ */
export async function cosechar(id_siembra, fecha = null) {
  const [r] = await pool.query(
    `UPDATE siembra
        SET fecha_cosecha_real = COALESCE(?, CURDATE()),
            updated_at = NOW()
      WHERE id_siembra = ? AND fecha_cosecha_real IS NULL`,
    [fecha, Number(id_siembra)]
  );
  return r.affectedRows === 1;
}
