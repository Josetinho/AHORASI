import React, { useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu } from 'primereact/menu';
import { Button } from 'primereact/button';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { Toast } from 'primereact/toast';
import { useAuth } from '../context/authContext';
import 'primeicons/primeicons.css';

const SidebarEncargado = () => {
  const { logoutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useRef(null);

const items = [
  {
    label: 'Menú Principal',
    items: [
      {
        label: 'Clientes',
        icon: 'pi pi-users',
        command: () => navigate('/gestion/clientes'),
        className: location.pathname === '/gestion/clientes' ? 'p-highlight' : ''
      },
      {
        label: 'Stock',    // <--- NUEVO ENLACE
        icon: 'pi pi-box',
        command: () => navigate('/gestion/stock'),
        className: location.pathname === '/gestion/stock' ? 'p-highlight' : ''
      },
      {
        label: 'Fletados',
        icon: 'pi pi-truck',
        command: () => navigate('/gestion/fletados'),
        className: location.pathname === '/gestion/fletados' ? 'p-highlight' : ''
      },
      {
        label: 'Catálogo',
        icon: 'pi pi-book',
        command: () => navigate('/gestion/catalogo'), // NUEVO
        className: location.pathname === '/gestion/catalogo' ? 'p-highlight' : ''
      },
      {
        label: 'Reservas',
        icon: 'pi pi-calendar',
        command: () => navigate('/gestion/reservas'), // NUEVO
        className: location.pathname === '/gestion/reservas' ? 'p-highlight' : ''
      },


    ]
  }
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
      width: '220px', 
      height: '100vh', 
      backgroundColor: '#007bff', 
      color: 'white', 
      padding: '1rem', 
      position: 'fixed', 
      top: 0, 
      left: 0 
    }}>
      <Menu 
        model={items} 
        popup={false} 
        style={{ width: '100%' }} 
      />
      
      <div style={{ marginTop: 'auto' }}>
        <Button
          label="Cerrar Sesión"
          icon="pi pi-sign-out"
          className="p-button-danger p-mt-3"
          onClick={handleLogout}
        />
      </div>
      
      <ConfirmDialog />
      <Toast ref={toast} position="top-center" />
    </div>
  );
};

export default SidebarEncargado;
