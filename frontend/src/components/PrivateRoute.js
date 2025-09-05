import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/authContext';

const PrivateRoute = ({ component, role }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Cargando...</div>;
  }

  if (!user || (role && user.rol !== role)) {
    return <Navigate to="/login" />;
  }

  return component;
};

export default PrivateRoute;
