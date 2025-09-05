const client = require('../config/db');

// Obtener todos los trajes con sus prendas
const getAllTrajes = async () => {
  const trajesResult = await client.query('SELECT * FROM trajes ORDER BY traje_id');
  const trajes = trajesResult.rows;

  // Obtener prendas para cada traje
  for (const traje of trajes) {
    const prendasResult = await client.query(
      'SELECT * FROM prendas WHERE traje_id = $1 ORDER BY prenda_id',
      [traje.traje_id]
    );
    traje.prendas = prendasResult.rows;
  }
  return trajes;
};

// Obtener un traje por ID (con prendas)
const getTrajeById = async (id) => {
  const trajeResult = await client.query('SELECT * FROM trajes WHERE traje_id = $1', [id]);
  if (trajeResult.rows.length === 0) {
    throw new Error('Traje no encontrado');
  }
  const traje = trajeResult.rows[0];
  const prendasResult = await client.query('SELECT * FROM prendas WHERE traje_id = $1 ORDER BY prenda_id', [id]);
  traje.prendas = prendasResult.rows;
  return traje;
};

// Registrar un nuevo traje (sin prendas)
const createTraje = async ({ nombre, descripcion, talla, color, cantidad_disponible, precio, imagen }) => {
  const query = `
    INSERT INTO trajes (nombre, descripcion, talla, color, cantidad_disponible, precio, imagen)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *
  `;
  const values = [nombre, descripcion, talla, color, cantidad_disponible, precio, imagen];
  const result = await client.query(query, values);
  return result.rows[0];
};

// Editar un traje (solo los campos del traje)
const updateTraje = async (id, data) => {
  const { nombre, descripcion, talla, color, cantidad_disponible, precio, imagen } = data;
  const query = `
    UPDATE trajes SET nombre=$1, descripcion=$2, talla=$3, color=$4, cantidad_disponible=$5, precio=$6, imagen=$7
    WHERE traje_id=$8
    RETURNING *
  `;
  const values = [nombre, descripcion, talla, color, cantidad_disponible, precio, imagen, id];
  const result = await client.query(query, values);
  if (result.rows.length === 0) throw new Error('Traje no encontrado');
  return result.rows[0];
};

// Eliminar un traje (y sus prendas asociadas)
const deleteTraje = async (id) => {
  // Primero eliminar prendas asociadas
  await client.query('DELETE FROM prendas WHERE traje_id=$1', [id]);
  // Luego eliminar el traje
  const result = await client.query('DELETE FROM trajes WHERE traje_id=$1 RETURNING *', [id]);
  if (result.rows.length === 0) throw new Error('Traje no encontrado');
  return result.rows[0];
};

// Buscar trajes por filtros (nombre, talla, color, etc)
const searchTrajes = async ({ nombre, talla, color }) => {
  let baseQuery = 'SELECT * FROM trajes WHERE 1=1';
  const params = [];
  let paramIndex = 1;

  if (nombre) {
    baseQuery += ` AND LOWER(nombre) LIKE LOWER($${paramIndex})`;
    params.push(`%${nombre}%`);
    paramIndex++;
  }
  if (talla) {
    baseQuery += ` AND talla = $${paramIndex}`;
    params.push(talla);
    paramIndex++;
  }
  if (color) {
    baseQuery += ` AND LOWER(color) = LOWER($${paramIndex})`;
    params.push(color);
    paramIndex++;
  }

  baseQuery += ' ORDER BY traje_id';
  const result = await client.query(baseQuery, params);

  // Adjuntar prendas a cada traje encontrado
  const trajes = result.rows;
  for (const traje of trajes) {
    const prendasResult = await client.query(
      'SELECT * FROM prendas WHERE traje_id = $1 ORDER BY prenda_id',
      [traje.traje_id]
    );
    traje.prendas = prendasResult.rows;
  }
  return trajes;
};

// Obtener prendas por traje
const getPrendasByTraje = async (traje_id) => {
  const result = await client.query('SELECT * FROM prendas WHERE traje_id = $1 ORDER BY prenda_id', [traje_id]);
  return result.rows;
};

// Registrar prenda
const createPrenda = async ({ traje_id, nombre_prenda, descripcion, talla, cantidad_disponible, estado }) => {
  const query = `
    INSERT INTO prendas (traje_id, nombre_prenda, descripcion, talla, cantidad_disponible, estado)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *
  `;
  const values = [traje_id, nombre_prenda, descripcion, talla, cantidad_disponible, estado];
  const result = await client.query(query, values);
  return result.rows[0];
};

// Editar prenda
const updatePrenda = async (prenda_id, data) => {
  const { nombre_prenda, descripcion, talla, cantidad_disponible, estado } = data;
  const query = `
    UPDATE prendas SET nombre_prenda=$1, descripcion=$2, talla=$3, cantidad_disponible=$4, estado=$5
    WHERE prenda_id=$6
    RETURNING *
  `;
  const values = [nombre_prenda, descripcion, talla, cantidad_disponible, estado, prenda_id];
  const result = await client.query(query, values);
  if (result.rows.length === 0) throw new Error('Prenda no encontrada');
  return result.rows[0];
};

// Eliminar prenda
const deletePrenda = async (prenda_id) => {
  const result = await client.query('DELETE FROM prendas WHERE prenda_id = $1 RETURNING *', [prenda_id]);
  if (result.rows.length === 0) throw new Error('Prenda no encontrada');
  return result.rows[0];
};


module.exports = {
  getAllTrajes,
  getTrajeById,
  createTraje,
  updateTraje,
  deleteTraje,
  searchTrajes,
  getPrendasByTraje,
  createPrenda,
  updatePrenda,
  deletePrenda,
};
