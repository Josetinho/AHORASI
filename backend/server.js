const express = require('express');
const dotenv = require('dotenv');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const stockRoutes = require('./routes/stockRoutes');
const fletadoRoutes = require('./routes/fletadoRoutes');
const catalogoRoutes = require('./routes/catalogoRoutes');
const reservaRoutes = require('./routes/reservaRoutes');
const reporteRoutes = require('./routes/reporteRoutes');
const cors = require('cors');




// Configurar variables de entorno
dotenv.config();

// Crear la aplicación Express
const app = express();

app.use(cors());

app.use((req, res, next) => {
  console.log(`Request received: ${req.method} ${req.url}`);
  next();
});

// Middleware para parsear el body de las solicitudes
app.use(express.json());

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/fletados', fletadoRoutes);
app.use('/api/catalogo', catalogoRoutes);
app.use('/api/reservas', reservaRoutes);
app.use('/api/reports', reporteRoutes);

// Iniciar el servidor
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});
