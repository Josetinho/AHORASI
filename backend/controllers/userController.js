const {
  registerUser,
  getUsers,
  updateUser,
  deleteUser,
  searchUserByCi,
  getClientes,
} = require('../models/userModel');

const registerUserController = async (req, res) => {
  try {
    const { nombre, apellido, ci, telefono, rol, contraseña } = req.body;
    const newUser = await registerUser(nombre, apellido, ci, telefono, rol, contraseña);
    res.status(201).json(newUser);
  } catch (error) {
    if (error.message === 'CI ya registrado') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
};

const getUsersController = async (req, res) => {
  try {
    const users = await getUsers();
    res.status(200).json(users);
  } catch (error) {
    console.error("ERROR AL OBTENER USUARIOS:", error);
    res.status(500).json({ error: error.message });
  }
};

const updateUserController = async (req, res) => {
  try {
    const { userId } = req.params;
    const { nombre, apellido, ci, telefono, rol } = req.body;
    const updatedUser = await updateUser(userId, { nombre, apellido, ci, telefono, rol });
    res.status(200).json(updatedUser);
  } catch (error) {
    if (
      error.message === 'CI ya está en uso por otro usuario' ||
      error.message === 'Usuario no encontrado'
    ) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
};

// Obtener solo los usuarios con rol 'cliente'
const getClientesController = async (req, res) => {
  try {
    const clientes = await getClientes();
    res.status(200).json(clientes);
  } catch (error) {
    console.error("ERROR AL OBTENER CLIENTES:", error);
    res.status(500).json({ error: error.message });
  }
};

const deleteUserController = async (req, res) => {
  try {
    const { userId } = req.params;
    await deleteUser(userId);
    res.status(200).json({ message: 'Usuario eliminado' });
  } catch (error) {
    if (error.message === 'Usuario no encontrado') {
      return res.status(404).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
};

// modelo searchUserByCi
const searchUserByCiController = async (req, res) => {
  const { ci } = req.query;

  if (!ci || ci.trim() === '') {
    return res.status(400).json({ error: 'Debe proporcionar un valor para CI' });
  }

  try {
    const users = await searchUserByCi(ci);
    res.status(200).json(users);
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
};

module.exports = {
  registerUser: registerUserController,
  getUsers: getUsersController,
  updateUser: updateUserController,
  deleteUser: deleteUserController,
  searchUserByCi: searchUserByCiController,
  getClientes: getClientesController,
};
