// routes/userRoutes.js
const express = require('express');
const router = express.Router();

const {
  registerUser,
  getUsers,
  updateUser,
  deleteUser,
  searchUserByCi,
  getClientes
} = require('../controllers/userController');

const { authMiddleware } = require('../middlewares/authMiddleware');

// Modelo de almacenamiento de tokens FCM (creado en el paso 3.3)
const { addFcmToken, removeFcmToken } = require('../models/pushModel');

// ----- Rutas existentes -----

// Crear un nuevo usuario (solo admin puede asignar roles de admin o encargado)
router.post('/register', registerUser);

// Obtener todos los usuarios (solo admin puede ver todos)
router.get('/', getUsers);

// Actualizar un usuario (solo admin o encargado pueden editar usuarios)
router.put('/:userId', updateUser);

// Eliminar un usuario (solo admin puede eliminar usuarios)
router.delete('/:userId', deleteUser);

// Buscar un usuario por su CI
router.get('/search', searchUserByCi);

// Obtener solo los clientes
router.get('/clientes', getClientes);

// ----- NUEVO: Gestión de token FCM del usuario autenticado -----

// Guardar/actualizar el token FCM del usuario actual
router.post('/me/fcm-token', authMiddleware, async (req, res) => {
  try {
    const usuario_id = req.user?.usuario_id;
    const { token } = req.body || {};
    if (!token) return res.status(400).json({ error: 'Token requerido' });
    await addFcmToken(usuario_id, token);
    res.json({ ok: true });
  } catch (err) {
    console.error('Error guardando FCM token:', err);
    res.status(500).json({ error: 'No se pudo registrar el token' });
  }
});

// Eliminar un token FCM concreto del usuario actual (p. ej., al cerrar sesión)
router.delete('/me/fcm-token', authMiddleware, async (req, res) => {
  try {
    const usuario_id = req.user?.usuario_id;
    const { token } = req.body || {};
    if (!token) return res.status(400).json({ error: 'Token requerido' });
    await removeFcmToken(usuario_id, token);
    res.json({ ok: true });
  } catch (err) {
    console.error('Error eliminando FCM token:', err);
    res.status(500).json({ error: 'No se pudo eliminar el token' });
  }
});

module.exports = router;
