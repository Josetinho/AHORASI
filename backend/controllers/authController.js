const jwt = require('jsonwebtoken');
const { registerUser, authenticateUser } = require('../models/userModel');

// Función para registrar un nuevo usuario
const register = async (req, res) => {
  try {
    const { nombre, apellido, ci, telefono, rol, contraseña } = req.body;
    const newUser = await registerUser(nombre, apellido, ci, telefono, rol, contraseña);
    res.status(201).json({ message: 'Usuario registrado con éxito', user: newUser });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Función para autenticar al usuario (Login)
const login = async (req, res) => {
  try {
    const { ci, contraseña } = req.body;
    const user = await authenticateUser(ci, contraseña);

    // Generar un JWT (token) para el usuario
    const token = jwt.sign({ usuario_id: user.usuario_id, rol: user.rol }, process.env.JWT_SECRET, { expiresIn: '1h' });

    res.status(200).json({
      message: 'Inicio de sesión exitoso',
      token, // Devolver el token de autenticación
      user: { usuario_id: user.usuario_id, nombre: user.nombre, rol: user.rol }
    });
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
};

module.exports = {
  register,
  login,
};
