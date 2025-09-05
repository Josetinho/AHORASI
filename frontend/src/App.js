import React from 'react';
import { AuthProvider } from './context/authContext';
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';

import Login from './components/login';
import Register from './components/register';
import Gestion from './components/Gestion';
import PrivateRoute from './components/PrivateRoute';
import './install-fab.css';
import InstallButton from './components/InstallButton';
import PushClient from './components/PushClient';

// Admin
import AdminDashboard from './components/AdminDashboard';
import ManageUsers from './components/ManageUsers';
import ManageStock from './components/ManageStock';
import Reports from './components/Reports';
import RegisterUser from './components/RegisterUser';
import CatalogoGridAdmin from './components/CatalogoGridAdmin';
import GestionReservasAdmin from './components/GestionReservasAdmin';

// Encargado
import GestionClientes from './components/GestionClientes';
import GestionFletados from './components/GestionFletados';

// Cliente
import CatalogoCliente from './components/CatalogoCliente';

import PWAStatus from './components/PWAStatus'; // <-- NUEVO
import './folk.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="app-container">
          <PWAStatus /> {/* <-- NUEVO: Toast global online/offline */}
          <InstallButton />   {/* botón flotante, aparece solo cuando hay prompt */}
          <PushClient />

          <Routes>
            {/* Rutas públicas */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/" element={<Navigate to="/login" />} />

            {/* Ruta cliente */}
            <Route
              path="/catalogo"
              element={<PrivateRoute role="cliente" component={<CatalogoCliente />} />}
            />

            {/* Ruta encargado con layout y rutas hijas */}
            <Route
              path="/gestion"
              element={<PrivateRoute role="encargado" component={<Gestion />} />}
            >
              <Route index element={<Navigate to="clientes" replace />} />
              <Route path="clientes" element={<GestionClientes />} />
              <Route path="stock" element={<ManageStock readOnly={true} />} />
              <Route path="fletados" element={<GestionFletados />} />
              <Route path="catalogo" element={<CatalogoGridAdmin />} />
              <Route path="reservas" element={<GestionReservasAdmin />} />
            </Route>

            {/* Ruta admin con layout y rutas hijas */}
            <Route
              path="/admin"
              element={<PrivateRoute role="admin" component={<AdminDashboard />} />}
            >
              <Route index element={<Navigate to="manage-users" replace />} />
              <Route path="manage-users" element={<ManageUsers />} />
              <Route path="manage-stock" element={<ManageStock />} />
              <Route path="reports" element={<Reports />} />
              <Route path="register" element={<RegisterUser />} />
              <Route path="catalogo" element={<CatalogoGridAdmin />} />
              <Route path="reservas" element={<GestionReservasAdmin />} />
            </Route>
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
