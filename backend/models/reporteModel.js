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

/* ================== FLETADOS (simple: traje + estado) ================== */
async function reporteFletados({ desde, hasta, estado, usuario_id, traje_id }) {
  const mode = await detectMode();
  if (mode === "none") return { rows: [], kpi: { operaciones:0, unidades:0, monto_total:0, und_pend:0, und_dev:0 } };

  const params = [];
  const idx = { i: 1 };
  let where = `WHERE 1=1`;

  if (mode === "items") {
    where = pushRange(where, params, idx, desde, hasta, "f.fecha_fletado");
    if (estado)     { where += ` AND f.estado = $${idx.i++}`;     params.push(estado); }
    if (usuario_id) { where += ` AND f.usuario_id = $${idx.i++}`; params.push(usuario_id); }
    if (traje_id)   { where += ` AND fi.traje_id = $${idx.i++}`;  params.push(traje_id); }

    const q = `
      SELECT t.nombre AS traje, f.estado
      FROM fletados f
      JOIN fletado_items fi ON fi.fletado_id = f.fletado_id
      JOIN trajes t         ON t.traje_id   = fi.traje_id
      ${where}
      ORDER BY f.fecha_fletado DESC
    `;
    const { rows } = await client.query(q, params);
    return { rows, kpi: {
      operaciones: rows.length,
      unidades: rows.length,
      monto_total: 0,
      und_pend: rows.filter(r=>r.estado==='pendiente').length,
      und_dev:  rows.filter(r=>r.estado==='devuelto').length
    }};
  }

  if (mode === "single") {
    where = pushRange(where, params, idx, desde, hasta, "f.fecha_fletado");
    if (estado)     { where += ` AND f.estado = $${idx.i++}`;     params.push(estado); }
    if (usuario_id) { where += ` AND f.usuario_id = $${idx.i++}`; params.push(usuario_id); }
    if (traje_id)   { where += ` AND f.traje_id = $${idx.i++}`;   params.push(traje_id); }

    const q = `
      SELECT t.nombre AS traje, f.estado
      FROM fletados f
      JOIN trajes t ON t.traje_id = f.traje_id
      ${where}
      ORDER BY f.fecha_fletado DESC
    `;
    const { rows } = await client.query(q, params);
    return { rows, kpi: {
      operaciones: rows.length,
      unidades: rows.length,
      monto_total: 0,
      und_pend: rows.filter(r=>r.estado==='pendiente').length,
      und_dev:  rows.filter(r=>r.estado==='devuelto').length
    }};
  }

  // legacy
  where = pushRange(where, params, idx, desde, hasta, "fl.fecha_fletado");
  if (estado)     { where += ` AND fl.estado = $${idx.i++}`;     params.push(estado); }
  if (usuario_id) { where += ` AND fl.usuario_id = $${idx.i++}`; params.push(usuario_id); }
  if (traje_id)   { where += ` AND fl.traje_id = $${idx.i++}`;   params.push(traje_id); }
  const q = `
    SELECT t.nombre AS traje, fl.estado
    FROM fletados_legacy fl
    JOIN trajes t ON t.traje_id = fl.traje_id
    ${where}
    ORDER BY fl.fecha_fletado DESC
  `;
  const { rows } = await client.query(q, params);
  return { rows, kpi: {
    operaciones: rows.length,
    unidades: rows.length,
    monto_total: 0,
    und_pend: rows.filter(r=>r.estado==='pendiente').length,
    und_dev:  rows.filter(r=>r.estado==='devuelto').length
  }};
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
