const client = require('../config/db');

const {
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
} = require('../models/stockModel');

// Listar todos los trajes (con prendas)
const getTrajesController = async (req, res) => {
  try {
    const trajes = await getAllTrajes();
    res.status(200).json(trajes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Ver un traje por ID (con prendas)
const getTrajeByIdController = async (req, res) => {
  try {
    const { id } = req.params;
    const traje = await getTrajeById(id);
    res.status(200).json(traje);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
};

// Registrar nuevo traje
const createTrajeController = async (req, res) => {
  try {
    const data = req.body;
    const nuevoTraje = await createTraje(data);
    res.status(201).json(nuevoTraje);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Editar traje
const updateTrajeController = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const trajeActualizado = await updateTraje(id, data);
    res.status(200).json(trajeActualizado);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
};

// Eliminar traje
const deleteTrajeController = async (req, res) => {
  try {
    const { id } = req.params;
    await deleteTraje(id);
    res.status(200).json({ message: 'Traje eliminado correctamente' });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
};

// Buscar trajes por filtros
const searchTrajesController = async (req, res) => {
  try {
    const { nombre, talla, color } = req.query;
    const trajes = await searchTrajes({ nombre, talla, color });
    res.status(200).json(trajes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Obtener todas las prendas de un traje
const getPrendasByTrajeController = async (req, res) => {
  try {
    const { traje_id } = req.params;
    const prendas = await getPrendasByTraje(traje_id);
    res.status(200).json(prendas);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Crear prenda asociada a un traje
const createPrendaController = async (req, res) => {
  try {
    console.log('Body recibido para crear prenda:', req.body);
    const prenda = await createPrenda(req.body);
    res.status(201).json(prenda);
  } catch (error) {
    console.error('Error al crear prenda:', error);
    res.status(500).json({ error: error.message });
  }
};

// Editar prenda
const updatePrendaController = async (req, res) => {
  try {
    const { prenda_id } = req.params;
    const prenda = await updatePrenda(prenda_id, req.body);
    res.status(200).json(prenda);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
};

// Eliminar prenda
const deletePrendaController = async (req, res) => {
  try {
    const { prenda_id } = req.params;
    await deletePrenda(prenda_id);
    res.status(200).json({ message: 'Prenda eliminada correctamente' });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
};
// controllers/stockController.js
const cambiarVisibilidadTraje = async (req, res) => {
  const { traje_id } = req.params;
  const { visible_para_cliente } = req.body;

  try {
    await client.query('UPDATE trajes SET visible_para_cliente = $1 WHERE traje_id = $2', [visible_para_cliente, traje_id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'No se pudo cambiar la visibilidad' });
  }
};


module.exports = {
  getTrajesController,
  getTrajeByIdController,
  createTrajeController,
  updateTrajeController,
  deleteTrajeController,
  searchTrajesController,
  getPrendasByTrajeController,
  createPrendaController,
  updatePrendaController,
  deletePrendaController,
  cambiarVisibilidadTraje,
};
