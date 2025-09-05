const jwt = require('jsonwebtoken');

// Middleware para autenticar el token JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  // Verifica si el header contiene el token en formato "Bearer <token>"
  const token = authHeader && authHeader.split(' ')[1];

  // Si no hay token, responde con un error
  if (!token) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }
//console.log(req.headers['authorization'])
  // Verifica el token usando JWT_SECRET que debe estar en tu .env
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido o expirado' });
    }
    req.user = user; // Almacena los datos del usuario decodificados en la request
    next();
  });
};

// Middleware para autorizar roles específicos
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.rol)) {
      return res.status(403).json({ error: 'Acceso denegado: rol no autorizado' });
    }
    next();
  };
};

module.exports = {
  authenticateToken,
  authorizeRoles,
  authMiddleware: authenticateToken,
};
