// routes/reservaRoutes.js
const express = require('express');
const router = express.Router();

const {
  crearReserva,
  editarReserva,
  cancelarReserva,
  fletarReserva,
  listarMisReservas,
  listarTodasReservas,
  detalleReserva
} = require('../controllers/reservaController');

const { authMiddleware, authorizeRoles } = require('../middlewares/authMiddleware');

// Crear una reserva (cliente)
router.post('/', authMiddleware, crearReserva);

// Editar garantía (encargado/admin) – solo reservas pendientes
router.patch('/:id', authMiddleware, authorizeRoles('encargado', 'admin'), editarReserva);

// Cancelar (cliente o encargado/admin)
router.patch('/:id/cancelar', authMiddleware, cancelarReserva);

// Fletar (encargado/admin)
router.patch('/:id/fletar', authMiddleware, authorizeRoles('encargado', 'admin'), fletarReserva);

// Mis reservas (cliente)
router.get('/mias', authMiddleware, listarMisReservas);

// Todas las reservas (encargado/admin)
router.get('/', authMiddleware, authorizeRoles('encargado', 'admin'), listarTodasReservas);

// Detalle de una reserva (cliente ve las suyas; encargado/admin ve todas)
router.get('/:id', authMiddleware, detalleReserva);

module.exports = router;
