// controllers/catalogoController.js
const client = require('../config/db');

const getCatalogo = async (req, res) => {
  const { rol } = req.user;

  try {
    let query = `
      SELECT
        t.traje_id,
        t.nombre,
        t.talla,
        t.color,
        /* DISPONIBLE REAL = stock físico - reservado pendiente (nunca < 0) */
        GREATEST(
          t.cantidad_disponible - COALESCE((
            SELECT SUM(ri.cantidad)
            FROM reservas r
            JOIN reserva_items ri ON ri.reserva_id = r.reserva_id
            WHERE r.estado = 'pendiente' AND ri.traje_id = t.traje_id
          ), 0),
          0
        ) AS cantidad_disponible,
        t.precio,
        t.imagen,
        t.descripcion,
        COALESCE((
          SELECT json_agg(DISTINCT jsonb_build_object('nombre_prenda', p2.nombre_prenda))
          FROM prendas p2 WHERE p2.traje_id = t.traje_id
        ), '[]'::json) AS prendas
      FROM trajes t
    `;

    const where = [];
    if (rol === 'cliente') {
      where.push(`t.visible_para_cliente = TRUE`);
      // opcional: si no quieres mostrar tarjetas con 0 disponible:
      // where.push(`t.cantidad_disponible > 0`);
    }
    if (where.length) query += ` WHERE ${where.join(' AND ')} `;
    query += ` ORDER BY t.nombre ASC, t.traje_id ASC `;

    const { rows } = await client.query(query);
    res.json(rows);
  } catch (err) {
    console.error('Error en catalogo:', err);
    res.status(500).json({ error: 'Error al obtener catálogo' });
  }
};

module.exports = { getCatalogo };
