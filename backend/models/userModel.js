const client = require('../config/db');
const bcrypt = require('bcryptjs');

const registerUser = async (nombre, apellido, ci, telefono, rol, contraseña) => {
  // Verificar si el CI ya existe para evitar duplicados
  const exists = await client.query('SELECT 1 FROM Usuarios WHERE ci = $1', [ci]);
  if (exists.rows.length > 0) {
    throw new Error('CI ya registrado');
  }

  const hashedPassword = await bcrypt.hash(contraseña, 10);
  const query = `
    INSERT INTO Usuarios (nombre, apellido, ci, telefono, rol, contraseña)
    VALUES ($1, $2, $3, $4, $5, $6) RETURNING usuario_id, nombre, apellido, ci, telefono, rol
  `;
  const values = [nombre, apellido, ci, telefono, rol, hashedPassword];
  const result = await client.query(query, values);
  return result.rows[0];
};

const authenticateUser = async (ci, contraseña) => {
  const query = 'SELECT * FROM Usuarios WHERE ci = $1';
  const result = await client.query(query, [ci]);

  if (result.rows.length === 0) {
    throw new Error('Usuario no encontrado');
  }

  const user = result.rows[0];
  const isMatch = await bcrypt.compare(contraseña, user.contraseña);

  if (!isMatch) {
    throw new Error('Contraseña incorrecta');
  }

  return user;
};

const getUsers = async () => {
  const result = await client.query('SELECT usuario_id, nombre, apellido, ci, telefono, rol FROM Usuarios');
  return result.rows;
};

const updateUser = async (userId, { nombre, apellido, ci, telefono, rol }) => {
  // Opcional: verificar si el CI a actualizar ya existe en otro usuario
  const checkCi = await client.query('SELECT usuario_id FROM Usuarios WHERE ci = $1 AND usuario_id != $2', [ci, userId]);
  if (checkCi.rows.length > 0) {
    throw new Error('CI ya está en uso por otro usuario');
  }

  const query = `
    UPDATE Usuarios SET nombre = $1, apellido = $2, ci = $3, telefono = $4, rol = $5
    WHERE usuario_id = $6 RETURNING usuario_id, nombre, apellido, ci, telefono, rol
  `;
  const values = [nombre, apellido, ci, telefono, rol, userId];
  const result = await client.query(query, values);

  if (result.rows.length === 0) {
    throw new Error('Usuario no encontrado');
  }

  return result.rows[0];
};

const deleteUser = async (userId) => {
  const result = await client.query('DELETE FROM Usuarios WHERE usuario_id = $1 RETURNING usuario_id', [userId]);

  if (result.rows.length === 0) {
    throw new Error('Usuario no encontrado');
  }

  return result.rows[0];
};

const searchUserByCi = async (ci) => {
  const query = 'SELECT usuario_id, nombre, apellido, ci, telefono, rol FROM Usuarios WHERE ci::text LIKE $1';
  const value = `%${ci}%`;
  const result = await client.query(query, [value]);

  if (result.rows.length === 0) {
    throw new Error('No se encontraron usuarios con ese CI');
  }

  return result.rows;
};

const getClientes = async () => {
  const query = 'SELECT usuario_id, nombre, apellido, ci, telefono FROM Usuarios WHERE rol = $1';
  const result = await client.query(query, ['cliente']);
  return result.rows;
};

module.exports = {
  registerUser,
  authenticateUser,
  getUsers,
  updateUser,
  deleteUser,
  searchUserByCi,
  getClientes,
};
