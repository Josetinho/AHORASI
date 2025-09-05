const express = require('express');
const router = express.Router();
const {
  createFletadoController,
  registrarDevolucionController,
  getFletadosController,
  getFletadoByIdController
} = require('../controllers/fletadoController');

// Registrar un fletado con múltiples ítems
router.post('/', createFletadoController);

// Marcar devolución (devuelve todos los ítems)
router.put('/:id/devolucion', registrarDevolucionController);

// Listar fletados (cabeceras)
router.get('/', getFletadosController);

// Detalle de un fletado
router.get('/:id', getFletadoByIdController);

module.exports = router;
