// controllers/catalogoController.js
const client = require('../config/db');

const getCatalogo = async (req, res) => {
  const { rol } = req.user; // viene del authMiddleware

  try {
    let query = `
      SELECT
        t.traje_id,
        t.nombre,
        t.talla,
        t.color,
        t.cantidad_disponible,
        t.precio,
        t.imagen,
        t.descripcion,

        /* Prendas del traje como array JSON [{nombre_prenda: "..."}] */
        COALESCE((
          SELECT json_agg(DISTINCT jsonb_build_object('nombre_prenda', p2.nombre_prenda))
          FROM prendas p2
          WHERE p2.traje_id = t.traje_id
        ), '[]'::json) AS prendas
      FROM trajes t
    `;

    const where = [];
    if (rol === 'cliente') {
      // según tu lógica actual para clientes
      where.push(`t.cantidad_disponible > 0`);
      where.push(`t.visible_para_cliente = TRUE`);
    }
    if (where.length) query += ` WHERE ${where.join(' AND ')} `;

    query += `
      ORDER BY t.nombre ASC, t.traje_id ASC
    `;

    const { rows } = await client.query(query);
    res.json(rows);
  } catch (err) {
    console.error('Error en catalogo:', err);
    res.status(500).json({ error: 'Error al obtener catálogo' });
  }
};

module.exports = { getCatalogo };
