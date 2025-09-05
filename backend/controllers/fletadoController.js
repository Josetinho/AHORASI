// controllers/fletadoController.js
const {
  createFletado,
  registrarDevolucion,
  getFletados,
  getFletadoById
} = require('../models/fletadoModel');

const createFletadoController = async (req, res) => {
  try {
    const fletado = await createFletado(req.body); // { usuario_id, garantia, items: [...] }
    res.status(201).json(fletado);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const registrarDevolucionController = async (req, res) => {
  try {
    await registrarDevolucion(req.params.id);
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const getFletadosController = async (req, res) => {
  try {
    const fletados = await getFletados(req.query);
    res.status(200).json(fletados);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getFletadoByIdController = async (req, res) => {
  try {
    const fletado = await getFletadoById(req.params.id);
    res.status(200).json(fletado);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
};

module.exports = {
  createFletadoController,
  registrarDevolucionController,
  getFletadosController,
  getFletadoByIdController
};
