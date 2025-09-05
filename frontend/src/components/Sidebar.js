import React from 'react';
import { Menu } from 'primereact/menu';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from 'primereact/button';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { useAuth } from '../context/authContext';

const Sidebar = () => {
  const { logoutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Detecta admin para el path '/admin'
  const isAdmin = location.pathname.startsWith('/admin');

  // Actualiza el menú para admin/encargado
  const items = [
    {
      label: 'Gestión',
      items: [
        { label: 'Usuarios', icon: 'pi pi-users', command: () => navigate('manage-users') },
        { label: 'Stock', icon: 'pi pi-box', command: () => navigate('manage-stock') },
        // SOLO si es admin o encargado mostramos Catálogo
        ...(isAdmin
          ? [
              { label: 'Catálogo', icon: 'pi pi-image', command: () => navigate('catalogo') },
            ]
          : []),
        { label: 'Reportes', icon: 'pi pi-chart-bar', command: () => navigate('reports') },
      ],
    },
  ];

  const handleLogout = () => {
    confirmDialog({
      message: '¿Estás seguro de que deseas cerrar sesión?',
      header: 'Confirmar cierre de sesión',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí',
      rejectLabel: 'No',
      accept: () => {
        logoutUser();
        navigate('/login');
      },
      reject: () => {},
    });
  };

  return (
    <div style={{
      width: '220px', height: '100vh', backgroundColor: '#007bff', color: 'white',
      padding: '1rem', position: 'fixed', top: 0, left: 0, display: 'flex', flexDirection: 'column'
    }}>
      <Menu model={items} popup={false} style={{ width: '100%' }} />
      <div style={{ marginTop: 'auto' }}>
        <Button
          label="cerrar sesión"
          icon="pi pi-sign-out"
          className="p-button-danger p-mt-3"
          onClick={handleLogout}
        />
      </div>
      <ConfirmDialog />
    </div>
  );
};

export default Sidebar;
