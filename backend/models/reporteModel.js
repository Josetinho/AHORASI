// models/reporteModel.js
const client = require("../config/db");

/* ---------- introspección de esquema ---------- */
async function tableExists(name) {
  const { rows } = await client.query(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables 
       WHERE table_schema = 'public' AND table_name = $1
     ) AS present`,
    [name]
  );
  return !!rows?.[0]?.present;
}
async function columnExists(table, column) {
  const { rows } = await client.query(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.columns 
       WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2
     ) AS present`,
    [table, column]
  );
  return !!rows?.[0]?.present;
}
function pushRange(where, params, idxRef, desde, hasta, col) {
  let w = where;
  if (desde) { w += ` AND ${col} >= $${idxRef.i++}::timestamp`; params.push(`${desde} 00:00:00`); }
  if (hasta) { w += ` AND ${col} <= $${idxRef.i++}::timestamp`; params.push(`${hasta} 23:59:59`); }
  return w;
}

/* Detecta modo de datos actual:
   - 'items'  -> fletado_items (tu BD actual)
   - 'single' -> fletados con traje_id + cantidad_fletada
   - 'legacy' -> fletados_legacy
*/
async function detectMode() {
  if (await tableExists("fletado_items")) return "items";              // <— ¡aquí está la clave!
  const hasTraje = await columnExists("fletados", "traje_id");
  const hasCant  = await columnExists("fletados", "cantidad_fletada");
  if (hasTraje && hasCant) return "single";
  if (await tableExists("fletados_legacy")) return "legacy";
  return "none";
}

async function reporteFletados({ desde, hasta, estado, usuario_id, traje_id, con_multa }) {
  const mode = await detectMode();
  if (mode === "none") {
    return {
      rows: [],
      resumen: { operaciones: 0, unidades: 0, pendientes: 0, devueltos: 0, con_multa: 0, multa_total: 0, monto_total: 0 },
      serie: []
    };
  }

  const params = [];
  const idx = { i: 1 };
  let where = `WHERE 1=1`;

  const pushRange = (col) => {
    if (desde) { where += ` AND ${col} >= $${idx.i++}::timestamp`; params.push(`${desde} 00:00:00`); }
    if (hasta) { where += ` AND ${col} <= $${idx.i++}::timestamp`; params.push(`${hasta} 23:59:59`); }
  };

  // Expresión reusable para días de atraso (>=0) y multa (Bs 5/día)
  const atrasoExpr = `GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (COALESCE(f.fecha_devolucion, NOW()) - f.fecha_fletado))/86400) - 1)`;

  if (mode === "items") {
    pushRange("f.fecha_fletado");
    if (estado)     { where += ` AND f.estado = $${idx.i++}`;     params.push(estado); }
    if (usuario_id) { where += ` AND f.usuario_id = $${idx.i++}`; params.push(usuario_id); }
    if (traje_id)   { where += ` AND fi.traje_id = $${idx.i++}`;  params.push(traje_id); }
    if (String(con_multa || "").toLowerCase() === "true") {
      where += ` AND ${atrasoExpr} > 0`;
    }

    // Detalle “profesional”
    const qDetalle = `
      SELECT
        f.fletado_id,
        f.fecha_fletado,
        f.fecha_devolucion,
        (u.nombre || ' ' || u.apellido) AS cliente,
        u.ci,
        f.estado,
        t.nombre AS traje,
        t.talla,
        t.color,
        fi.cantidad,
        fi.precio_unitario,
        (fi.cantidad * fi.precio_unitario) AS monto,
        ${atrasoExpr} AS dias_atraso,
        (${atrasoExpr} * 5) AS multa
      FROM fletados f
      JOIN usuarios u       ON u.usuario_id = f.usuario_id
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      JOIN trajes t         ON t.traje_id   = fi.traje_id
      ${where}
      ORDER BY f.fecha_fletado DESC, f.fletado_id DESC
    `;

    // KPIs
    const qKPIs = `
      SELECT
        COUNT(DISTINCT f.fletado_id) AS operaciones,
        SUM(fi.cantidad)             AS unidades,
        SUM(fi.cantidad * fi.precio_unitario) AS monto_total,
        SUM(CASE WHEN f.estado='pendiente' THEN 1 ELSE 0 END) AS pend_ops,
        SUM(CASE WHEN f.estado='devuelto'  THEN 1 ELSE 0 END) AS dev_ops,
        SUM(CASE WHEN ${atrasoExpr} > 0 THEN 1 ELSE 0 END)    AS con_multa_ops,
        SUM(CASE WHEN ${atrasoExpr} > 0 THEN (${atrasoExpr} * 5) ELSE 0 END) AS multa_total
      FROM fletados f
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      ${where}
    `;

    // Serie (opcional): conteo de operaciones por día por estado
    const qSerie = `
      SELECT
        TO_CHAR(f.fecha_fletado, 'YYYY-MM-DD') AS periodo,
        COUNT(DISTINCT CASE WHEN f.estado='pendiente' THEN f.fletado_id END) AS pendientes,
        COUNT(DISTINCT CASE WHEN f.estado='devuelto'  THEN f.fletado_id END) AS devueltos
      FROM fletados f
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      ${where}
      GROUP BY 1
      ORDER BY 1
    `;

    const [det, kpi, ser] = await Promise.all([
      client.query(qDetalle, params),
      client.query(qKPIs,    params),
      client.query(qSerie,   params),
    ]);

    const resumen = {
      operaciones: Number(kpi.rows?.[0]?.operaciones || 0),
      unidades:    Number(kpi.rows?.[0]?.unidades    || 0),
      pendientes:  Number(kpi.rows?.[0]?.pend_ops    || 0),
      devueltos:   Number(kpi.rows?.[0]?.dev_ops     || 0),
      con_multa:   Number(kpi.rows?.[0]?.con_multa_ops || 0),
      multa_total: Number(kpi.rows?.[0]?.multa_total || 0),
      monto_total: Number(kpi.rows?.[0]?.monto_total || 0),
    };

    return {
      rows: det.rows.map(r => ({
        ...r,
        cantidad: Number(r.cantidad || 0),
        precio_unitario: Number(r.precio_unitario || 0),
        monto: Number(r.monto || 0),
        dias_atraso: Number(r.dias_atraso || 0),
        multa: Number(r.multa || 0),
      })),
      resumen,
      serie: ser.rows.map(s => ({
        periodo: s.periodo,
        pendientes: Number(s.pendientes || 0),
        devueltos: Number(s.devueltos || 0),
      }))
    };
  }

  // Si estás en esquemas antiguos, devolvemos el payload básico actual
  // (misma forma que antes) para no romper nada.
  where = `WHERE 1=1`;
  pushRange(mode === "legacy" ? "fl.fecha_fletado" : "f.fecha_fletado");
  if (estado)     { where += mode === "legacy" ? ` AND fl.estado = $${idx.i++}` : ` AND f.estado = $${idx.i++}`;     params.push(estado); }
  if (usuario_id) { where += mode === "legacy" ? ` AND fl.usuario_id = $${idx.i++}` : ` AND f.usuario_id = $${idx.i++}`; params.push(usuario_id); }
  if (traje_id)   { where += mode === "legacy" ? ` AND fl.traje_id = $${idx.i++}` : ` AND f.traje_id = $${idx.i++}`;   params.push(traje_id); }

  const q = mode === "legacy" ? `
    SELECT t.nombre AS traje, fl.estado
    FROM fletados_legacy fl
    JOIN trajes t ON t.traje_id = fl.traje_id
    ${where}
    ORDER BY fl.fecha_fletado DESC
  ` : `
    SELECT t.nombre AS traje, f.estado
    FROM fletados f
    JOIN trajes t ON t.traje_id = f.traje_id
    ${where}
    ORDER BY f.fecha_fletado DESC
  `;
  const { rows } = await client.query(q, params);
  return {
    rows,
    resumen: {
      operaciones: rows.length,
      unidades: rows.length,
      pendientes: rows.filter(r => r.estado === 'pendiente').length,
      devueltos:  rows.filter(r => r.estado === 'devuelto').length,
      con_multa:  0,
      multa_total: 0,
      monto_total: 0
    },
    serie: []
  };
}


/* ================== RANKING (sum cantidad) ================== */
async function rankingTrajes({ desde, hasta, limit = 20 }) {
  const mode = await detectMode();
  if (mode === "none") return [];
  const params = [];
  const idx = { i: 1 };
  let where = `WHERE 1=1`;

  if (mode === "items") {
    where = pushRange(where, params, idx, desde, hasta, "f.fecha_fletado");
    const q = `
      SELECT t.nombre, SUM(fi.cantidad) AS cantidad
      FROM fletados f
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      JOIN trajes t         ON t.traje_id   = fi.traje_id
      ${where}
      GROUP BY t.nombre
      ORDER BY cantidad DESC
      LIMIT $${idx.i++}
    `;
    params.push(Number(limit)||20);
    const { rows } = await client.query(q, params);
    return rows.map(r => ({ nombre: r.nombre, cantidad: Number(r.cantidad||0) }));
  }

  if (mode === "single") {
    where = pushRange(where, params, idx, desde, hasta, "f.fecha_fletado");
    const q = `
      SELECT t.nombre, SUM(f.cantidad_fletada) AS cantidad
      FROM fletados f
      JOIN trajes t ON t.traje_id = f.traje_id
      ${where}
      GROUP BY t.nombre
      ORDER BY cantidad DESC
      LIMIT $${idx.i++}
    `;
    params.push(Number(limit)||20);
    const { rows } = await client.query(q, params);
    return rows.map(r => ({ nombre: r.nombre, cantidad: Number(r.cantidad||0) }));
  }

  // legacy
  where = pushRange(where, params, idx, desde, hasta, "fl.fecha_fletado");
  const q = `
    SELECT t.nombre, SUM(fl.cantidad_fletada) AS cantidad
    FROM fletados_legacy fl
    JOIN trajes t ON t.traje_id = fl.traje_id
    ${where}
    GROUP BY t.nombre
    ORDER BY cantidad DESC
    LIMIT $${idx.i++}
  `;
  params.push(Number(limit)||20);
  const { rows } = await client.query(q, params);
  return rows.map(r => ({ nombre: r.nombre, cantidad: Number(r.cantidad||0) }));
}

/* ================== INGRESOS (detalle + serie + resumen) ================== */
async function reporteIngresos({ desde, hasta, estado = "todos", usuario_id, group_by = "day" }) {
  const mode = await detectMode();
  if (mode === "none") {
    return { rows: [], serie: [], resumen: { operaciones: 0, cantidad_total: 0, monto_total: 0, monto_pendiente: 0, monto_devuelto: 0 } };
  }
  const params = [];
  const idx = { i: 1 };
  let where = `WHERE 1=1`;

  const dateExpr = (prefix) =>
    group_by === "year"  ? `TO_CHAR(${prefix}.fecha_fletado, 'YYYY')`    :
    group_by === "month" ? `TO_CHAR(${prefix}.fecha_fletado, 'YYYY-MM')` :
                           `TO_CHAR(${prefix}.fecha_fletado, 'YYYY-MM-DD')`;

  if (mode === "items") {
    where = pushRange(where, params, idx, desde, hasta, "f.fecha_fletado");
    if (usuario_id) { where += ` AND f.usuario_id = $${idx.i++}`; params.push(usuario_id); }
    if (estado !== "todos") { where += ` AND f.estado = $${idx.i++}`; params.push(estado); }

    const qDetalle = `
      SELECT f.fecha_fletado AS fecha, u.nombre AS cliente, t.nombre AS traje,
             'fletado' AS tipo, f.estado, fi.cantidad,
             (fi.cantidad * fi.precio_unitario) AS monto
      FROM fletados f
      JOIN usuarios u       ON u.usuario_id = f.usuario_id
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      JOIN trajes t         ON t.traje_id   = fi.traje_id
      ${where}
      ORDER BY f.fecha_fletado DESC
    `;
    const qSerie = `
      SELECT ${dateExpr("f")} AS periodo, SUM(fi.cantidad * fi.precio_unitario) AS monto
      FROM fletados f
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      ${where}
      GROUP BY 1
      ORDER BY 1
    `;
    const qRes = `
      SELECT COUNT(DISTINCT f.fletado_id) AS operaciones,
             SUM(fi.cantidad) AS cantidad_total,
             SUM(fi.cantidad * fi.precio_unitario) AS monto_total,
             SUM(CASE WHEN f.estado='pendiente' THEN (fi.cantidad * fi.precio_unitario) ELSE 0 END) AS monto_pendiente,
             SUM(CASE WHEN f.estado='devuelto'  THEN (fi.cantidad * fi.precio_unitario) ELSE 0 END) AS monto_devuelto
      FROM fletados f
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      ${where}
    `;
    const [d,s,r] = await Promise.all([client.query(qDetalle, params), client.query(qSerie, params), client.query(qRes, params)]);
    return {
      rows: d.rows.map(x => ({ ...x, cantidad: Number(x.cantidad||0), monto: Number(x.monto||0) })),
      serie: s.rows.map(x => ({ periodo: x.periodo, monto: Number(x.monto||0) })),
      resumen: {
        operaciones: Number(r.rows?.[0]?.operaciones || 0),
        cantidad_total: Number(r.rows?.[0]?.cantidad_total || 0),
        monto_total: Number(r.rows?.[0]?.monto_total || 0),
        monto_pendiente: Number(r.rows?.[0]?.monto_pendiente || 0),
        monto_devuelto: Number(r.rows?.[0]?.monto_devuelto || 0),
      }
    };
  }

  if (mode === "single") {
    where = pushRange(where, params, idx, desde, hasta, "f.fecha_fletado");
    if (usuario_id) { where += ` AND f.usuario_id = $${idx.i++}`; params.push(usuario_id); }
    if (estado !== "todos") { where += ` AND f.estado = $${idx.i++}`; params.push(estado); }

    const qDetalle = `
      SELECT f.fecha_fletado AS fecha, u.nombre AS cliente, t.nombre AS traje,
             'fletado' AS tipo, f.estado, f.cantidad_fletada AS cantidad,
             (f.cantidad_fletada * t.precio) AS monto
      FROM fletados f
      JOIN usuarios u ON u.usuario_id = f.usuario_id
      JOIN trajes   t ON t.traje_id   = f.traje_id
      ${where}
      ORDER BY f.fecha_fletado DESC
    `;
    const qSerie = `
      SELECT ${dateExpr("f")} AS periodo, SUM(f.cantidad_fletada * t.precio) AS monto
      FROM fletados f
      JOIN trajes t ON t.traje_id = f.traje_id
      ${where}
      GROUP BY 1
      ORDER BY 1
    `;
    const qRes = `
      SELECT COUNT(*) AS operaciones,
             SUM(f.cantidad_fletada) AS cantidad_total,
             SUM(f.cantidad_fletada * t.precio) AS monto_total,
             SUM(CASE WHEN f.estado='pendiente' THEN (f.cantidad_fletada * t.precio) ELSE 0 END) AS monto_pendiente,
             SUM(CASE WHEN f.estado='devuelto'  THEN (f.cantidad_fletada * t.precio) ELSE 0 END) AS monto_devuelto
      FROM fletados f
      JOIN trajes t ON t.traje_id = f.traje_id
      ${where}
    `;
    const [d,s,r] = await Promise.all([client.query(qDetalle, params), client.query(qSerie, params), client.query(qRes, params)]);
    return {
      rows: d.rows.map(x => ({ ...x, cantidad: Number(x.cantidad||0), monto: Number(x.monto||0) })),
      serie: s.rows.map(x => ({ periodo: x.periodo, monto: Number(x.monto||0) })),
      resumen: {
        operaciones: Number(r.rows?.[0]?.operaciones || 0),
        cantidad_total: Number(r.rows?.[0]?.cantidad_total || 0),
        monto_total: Number(r.rows?.[0]?.monto_total || 0),
        monto_pendiente: Number(r.rows?.[0]?.monto_pendiente || 0),
        monto_devuelto: Number(r.rows?.[0]?.monto_devuelto || 0),
      }
    };
  }

  // legacy
  where = pushRange(where, params, idx, desde, hasta, "fl.fecha_fletado");
  if (usuario_id) { where += ` AND fl.usuario_id = $${idx.i++}`; params.push(usuario_id); }
  if (estado !== "todos") { where += ` AND fl.estado = $${idx.i++}`; params.push(estado); }

  const qDetalle = `
    SELECT fl.fecha_fletado AS fecha, u.nombre AS cliente, t.nombre AS traje,
           'fletado' AS tipo, fl.estado, fl.cantidad_fletada AS cantidad,
           (fl.cantidad_fletada * t.precio) AS monto
    FROM fletados_legacy fl
    JOIN usuarios u ON u.usuario_id = fl.usuario_id
    JOIN trajes   t ON t.traje_id   = fl.traje_id
    ${where}
    ORDER BY fl.fecha_fletado DESC
  `;
  const qSerie = `
    SELECT ${dateExpr("fl")} AS periodo, SUM(fl.cantidad_fletada * t.precio) AS monto
    FROM fletados_legacy fl
    JOIN trajes t ON t.traje_id = fl.traje_id
    ${where}
    GROUP BY 1
    ORDER BY 1
  `;
  const qRes = `
    SELECT COUNT(*) AS operaciones,
           SUM(fl.cantidad_fletada) AS cantidad_total,
           SUM(fl.cantidad_fletada * t.precio) AS monto_total,
           SUM(CASE WHEN fl.estado='pendiente' THEN (fl.cantidad_fletada * t.precio) ELSE 0 END) AS monto_pendiente,
           SUM(CASE WHEN fl.estado='devuelto'  THEN (fl.cantidad_fletada * t.precio) ELSE 0 END) AS monto_devuelto
    FROM fletados_legacy fl
    JOIN trajes t ON t.traje_id = fl.traje_id
    ${where}
  `;
  const [d,s,r] = await Promise.all([client.query(qDetalle, params), client.query(qSerie, params), client.query(qRes, params)]);
  return {
    rows: d.rows.map(x => ({ ...x, cantidad: Number(x.cantidad||0), monto: Number(x.monto||0) })),
    serie: s.rows.map(x => ({ periodo: x.periodo, monto: Number(x.monto||0) })),
    resumen: {
      operaciones: Number(r.rows?.[0]?.operaciones || 0),
      cantidad_total: Number(r.rows?.[0]?.cantidad_total || 0),
      monto_total: Number(r.rows?.[0]?.monto_total || 0),
      monto_pendiente: Number(r.rows?.[0]?.monto_pendiente || 0),
      monto_devuelto: Number(r.rows?.[0]?.monto_devuelto || 0),
    }
  };
}

module.exports = { reporteFletados, rankingTrajes, reporteIngresos };
