// models/fletadoModel.js
const client = require('../config/db');

// Formatea fecha a "DD/MM/YYYY HH:mm"
function formatFechaHora(fecha) {
  const d = new Date(fecha);
  const pad = (n) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Crea un fletado con múltiples ítems en una sola transacción.
 * payload: { usuario_id, garantia, items: [{ traje_id, cantidad }] }
 */
const createFletado = async ({ usuario_id, garantia, items }) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Debe enviar al menos un ítem');
  }
  const fecha_fletado = new Date();
  const fecha_devolucion = new Date(fecha_fletado.getTime() + 24 * 60 * 60 * 1000); // +24h

  try {
    await client.query('BEGIN');

    // 1) Crear cabecera
    const cab = await client.query(
      `INSERT INTO fletados (usuario_id, garantia, fecha_fletado, fecha_devolucion, estado)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [usuario_id, garantia || null, fecha_fletado, fecha_devolucion, 'pendiente']
    );
    const fletado = cab.rows[0];

    // 2) Validar y crear ítems + descontar stock
    for (const it of items) {
      const { traje_id, cantidad } = it;
      if (!traje_id || !cantidad || cantidad <= 0) {
        throw new Error('Ítem inválido');
      }

      // Traje & stock
      const trajeRes = await client.query('SELECT * FROM trajes WHERE traje_id = $1', [traje_id]);
      const traje = trajeRes.rows[0];
      if (!traje) throw new Error('Traje no encontrado');
      if (traje.cantidad_disponible < cantidad) throw new Error('Stock insuficiente');

      // Descontar stock del traje
      await client.query(
        'UPDATE trajes SET cantidad_disponible = cantidad_disponible - $1 WHERE traje_id = $2',
        [cantidad, traje_id]
      );

      // Descontar stock de cada prenda del traje
      const prendas = (await client.query('SELECT * FROM prendas WHERE traje_id = $1', [traje_id])).rows;
      for (const p of prendas) {
        if (p.cantidad_disponible < cantidad) throw new Error('Stock insuficiente en prenda');
        await client.query(
          'UPDATE prendas SET cantidad_disponible = cantidad_disponible - $1 WHERE prenda_id = $2',
          [cantidad, p.prenda_id]
        );
      }

      // Crear ítem
      await client.query(
        `INSERT INTO fletado_items (fletado_id, traje_id, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`,
        [fletado.fletado_id, traje_id, cantidad, traje.precio || 0]
      );
    }

    await client.query('COMMIT');
    return fletado;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
};

/**
 * Marca devolución del fletado (todas sus líneas) y restaura stock.
 */
const registrarDevolucion = async (fletado_id) => {
  try {
    await client.query('BEGIN');

    const cabRes = await client.query('SELECT * FROM fletados WHERE fletado_id = $1', [fletado_id]);
    const cab = cabRes.rows[0];
    if (!cab) throw new Error('Fletado no encontrado');
    if (cab.estado === 'devuelto') throw new Error('Ya devuelto');

    const items = (await client.query(
      `SELECT * FROM fletado_items WHERE fletado_id = $1`,
      [fletado_id]
    )).rows;

    // Devolver stock de cada ítem (traje + prendas)
    for (const it of items) {
      await client.query(
        'UPDATE trajes SET cantidad_disponible = cantidad_disponible + $1 WHERE traje_id = $2',
        [it.cantidad, it.traje_id]
      );
      const prendas = (await client.query('SELECT * FROM prendas WHERE traje_id = $1', [it.traje_id])).rows;
      for (const p of prendas) {
        await client.query(
          'UPDATE prendas SET cantidad_disponible = cantidad_disponible + $1 WHERE prenda_id = $2',
          [it.cantidad, p.prenda_id]
        );
      }
    }

    // Actualizar cabecera
    const ahora = new Date();
    await client.query(
      `UPDATE fletados SET estado = 'devuelto', fecha_devolucion = $1 WHERE fletado_id = $2`,
      [ahora, fletado_id]
    );

    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
};

/**
 * Lista de fletados (cabeceras) con pequeño resumen.
 */
const getFletados = async (filtros = {}) => {
  let q = `
    SELECT f.fletado_id, f.usuario_id, f.garantia, f.fecha_fletado, f.fecha_devolucion, f.estado,
           u.nombre || ' ' || u.apellido AS cliente
    FROM fletados f
    JOIN usuarios u ON u.usuario_id = f.usuario_id
    WHERE 1=1`;
  const params = [];
  let idx = 1;

  if (filtros.estado) {
    q += ` AND f.estado = $${idx++}`;
    params.push(filtros.estado);
  }
  if (filtros.fecha) {
    q += ` AND DATE(f.fecha_fletado) = $${idx++}`;
    params.push(filtros.fecha);
  }
  q += ' ORDER BY f.fecha_fletado DESC';

  const res = await client.query(q, params);
  const filas = res.rows;

  // Complementar con resumen de ítems
  for (const f of filas) {
    const its = (await client.query(
      `SELECT i.*, t.nombre AS traje
       FROM fletado_items i
       JOIN trajes t ON t.traje_id = i.traje_id
       WHERE i.fletado_id = $1`,
      [f.fletado_id]
    )).rows;

    f.items_resumen = its.map(it => `${it.traje} x${it.cantidad}`).join(' | ');
    f.cantidad_total = its.reduce((s, it) => s + Number(it.cantidad || 0), 0);
    // Para compatibilidad con la tabla actual:
    f.traje = f.items_resumen; // columna "Traje"
    f.cantidad_fletada = f.cantidad_total; // columna "Cantidad"
    f.fecha_fletado = formatFechaHora(f.fecha_fletado);
    f.fecha_devolucion = f.fecha_devolucion ? formatFechaHora(f.fecha_devolucion) : null;
  }

  return filas;
};

/**
 * Detalle de un fletado (cabecera + ítems completos + prendas)
 */
const getFletadoById = async (id) => {
  const cabRes = await client.query(
    `SELECT f.*, u.nombre, u.apellido, u.ci, u.telefono, u.usuario_id
     FROM fletados f
     JOIN usuarios u ON u.usuario_id = f.usuario_id
     WHERE f.fletado_id = $1`,
    [id]
  );
  const f = cabRes.rows[0];
  if (!f) throw new Error('Fletado no encontrado');

  const items = (await client.query(
    `SELECT i.item_id, i.traje_id, i.cantidad, i.precio_unitario,
            t.nombre, t.talla, t.color
     FROM fletado_items i
     JOIN trajes t ON t.traje_id = i.traje_id
     WHERE i.fletado_id = $1`,
    [id]
  )).rows;

  // Traer prendas por cada ítem
  for (const it of items) {
    const prendas = (await client.query(
      `SELECT nombre_prenda FROM prendas WHERE traje_id = $1`,
      [it.traje_id]
    )).rows.map(x => x.nombre_prenda);
    it.prendas = prendas;
    it.precio_total = Number(it.precio_unitario || 0) * Number(it.cantidad || 0);
  }

  const precio_total = items.reduce((s, it) => s + (Number(it.precio_unitario || 0) * Number(it.cantidad || 0)), 0);

  return {
    fletado_id: f.fletado_id,
    garantia: f.garantia || null,
    estado: f.estado,
    fecha_fletado: formatFechaHora(f.fecha_fletado),
    fecha_devolucion: f.fecha_devolucion ? formatFechaHora(f.fecha_devolucion) : null,
    cliente: `${f.nombre} ${f.apellido}`,
    cliente_detalle: {
      usuario_id: f.usuario_id,
      nombre: f.nombre,
      apellido: f.apellido,
      ci: f.ci,
      telefono: f.telefono
    },
    trajes: items.map(it => ({
      nombre: it.nombre,
      talla: it.talla,
      color: it.color,
      cantidad: it.cantidad,
      prendas: it.prendas,
      precio_unitario: it.precio_unitario,
      precio_total: it.precio_total
    })),
    precio_total
  };
};

module.exports = {
  createFletado,
  registrarDevolucion,
  getFletados,
  getFletadoById
};
