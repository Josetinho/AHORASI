const express = require('express');
const router = express.Router();

const {
  getTrajesController,
  getTrajeByIdController,
  createTrajeController,
  updateTrajeController,
  deleteTrajeController,
  searchTrajesController,
  getPrendasByTrajeController,
  createPrendaController,
  updatePrendaController,
  deletePrendaController
} = require('../controllers/stockController');

// --- Rutas de trajes ---
// Búsqueda avanzada primero, para evitar conflicto con /:id
router.get('/search', searchTrajesController);

// Listar todos los trajes con prendas
router.get('/', getTrajesController);

// Registrar un nuevo traje
router.post('/', createTrajeController);

// Editar un traje
router.put('/:id', updateTrajeController);

// Eliminar un traje
router.delete('/:id', deleteTrajeController);

// Ver detalles de un traje por ID
router.get('/:id', getTrajeByIdController);

// Prendas de un traje específico
router.get('/:traje_id/prendas', getPrendasByTrajeController);
// Crear prenda
router.post('/:traje_id/prendas', createPrendaController);
// Editar prenda
router.put('/prendas/:prenda_id', updatePrendaController);
// Eliminar prenda
router.delete('/prendas/:prenda_id', deletePrendaController);

module.exports = router;
