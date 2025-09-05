import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { ProgressSpinner } from 'primereact/progressspinner';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { useNavigate } from 'react-router-dom';


const ManageUsers = () => {
  const [users, setUsers] = useState([]);
  const [editingUserId, setEditingUserId] = useState(null);
  const [editFormData, setEditFormData] = useState({
    nombre: '',
    apellido: '',
    ci: '',
    telefono: '',
    rol: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchCi, setSearchCi] = useState('');
  const toast = useRef(null);
  const debounceTimeout = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
  setLoading(true);
  setError('');
  try {
    const token = localStorage.getItem('token');
    const config = {
      headers: { Authorization: `Bearer ${token}` }
    };
    const response = await axios.get('http://localhost:5000/api/users', config);
    setUsers(response.data);
  } catch (err) {
    setError('Error al cargar usuarios');
    if (toast.current) toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar usuarios' });
  } finally {
    setLoading(false);
  }
};


  const startEditing = (user) => {
    setEditingUserId(user.usuario_id);
    setEditFormData({
      nombre: user.nombre,
      apellido: user.apellido,
      ci: user.ci,
      telefono: user.telefono || '',
      rol: user.rol,
    });
  };

  const cancelEditing = () => {
    setEditingUserId(null);
    setEditFormData({
      nombre: '',
      apellido: '',
      ci: '',
      telefono: '',
      rol: '',
    });
  };

  const handleEditChange = (e) => {
    setEditFormData({
      ...editFormData,
      [e.target.name]: e.target.value,
    });
  };

  const saveEdit = async () => {
    const { nombre, apellido, ci, telefono, rol } = editFormData;
    if (!nombre || !apellido || !ci || !rol) {
      if (toast.current) toast.current.show({ severity: 'warn', summary: 'Campos incompletos', detail: 'Complete todos los campos obligatorios' });
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const config = {
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      };
      await axios.put(
        `http://localhost:5000/api/users/${editingUserId}`, 
        { nombre, apellido, ci, telefono, rol },
        config
      );
      if (toast.current) toast.current.show({ severity: 'success', summary: 'Guardado', detail: 'Usuario actualizado' });
      cancelEditing();
      fetchUsers();
    } catch (error) {
      const msg = error.response?.data?.error || 'Error al actualizar usuario';
      if (toast.current) toast.current.show({ severity: 'error', summary: 'Error', detail: msg });
      
      // Si el token es inválido o expiró, redirigir al login
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      }
    }
  };

  const searchUserByCi = async (ci) => {
    if (ci.trim() === '') {
      fetchUsers();
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`http://localhost:5000/api/users/search?ci=${ci}`);
      setUsers(response.data);
    } catch (err) {
      setUsers([]);
      setError('No se encontraron usuarios con ese CI');
      if (toast.current) toast.current.show({ severity: 'warn', summary: 'No encontrado', detail: 'No se encontraron usuarios con ese CI' });
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchCi(value);
    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    debounceTimeout.current = setTimeout(() => {
      if (value.trim() === '') {
        fetchUsers();
      } else {
        searchUserByCi(value.trim());
      }
    }, 500);
  };

  const handleSearchButtonClick = () => {
    searchUserByCi(searchCi.trim());
  };

  // Confirmación antes de eliminar usuario
  const confirmDelete = (usuario_id) => {
    confirmDialog({
      message: '¿Está seguro que desea eliminar este usuario?',
      header: 'Confirmar eliminación',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí',
      rejectLabel: 'No',
      accept: () => handleDelete(usuario_id),
      reject: () => {},
    });
  };

  // Eliminar usuario
  const handleDelete = async (usuario_id) => {
    try {
      const token = localStorage.getItem('token');
      const config = {
        headers: { 
          'Authorization': `Bearer ${token}`
        }
      };
      await axios.delete(`http://localhost:5000/api/users/${usuario_id}`, config);
      setUsers(users.filter(user => user.usuario_id !== usuario_id));
      if (toast.current) toast.current.show({ severity: 'success', summary: 'Eliminado', detail: 'Usuario eliminado correctamente' });
    } catch (error) {
      const msg = error.response?.data?.error || 'No se pudo eliminar el usuario';
      if (toast.current) toast.current.show({ severity: 'error', summary: 'Error', detail: msg });
      
      // Si el token es inválido o expiró, redirigir al login
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      }
    }
  };

  return (
    <div className="manage-users-container">
      <Toast ref={toast} />
      <ConfirmDialog />
      <h2 className="manage-users-header">Lista de Usuarios</h2>

      <Button
        label="Registrar Nuevo Usuario"
        icon="pi pi-user-plus"
        className="p-button-success p-mb-3"
        onClick={() => navigate('/admin/register')}
      />

      <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
        <InputText
          placeholder="Buscar por CI"
          value={searchCi}
          onChange={handleSearchChange}
          onKeyDown={(e) => e.key === 'Enter' && handleSearchButtonClick()}
          style={{ flexGrow: 1 }}
        />
        <Button icon="pi pi-search" onClick={handleSearchButtonClick} />
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <ProgressSpinner />
        </div>
      ) : error ? (
        <p style={{ color: 'red' }}>{error}</p>
      ) : (
        <table className="manage-users-table">
          <thead>
            <tr>
              <th >Nombre</th>
              <th>Apellido</th>
              <th>Cédula</th>
              <th>Teléfono</th>
              <th>Rol</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center' }}>No hay usuarios registrados</td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.usuario_id}>
                  <td style={{ width: '6rem' }}>
                    {editingUserId === user.usuario_id ? (
                      <InputText name="nombre" value={editFormData.nombre} onChange={handleEditChange} />
                    ) : (
                      user.nombre
                    )}
                  </td>
                  <td>
                    {editingUserId === user.usuario_id ? (
                      <InputText name="apellido" value={editFormData.apellido} onChange={handleEditChange} />
                    ) : (
                      user.apellido
                    )}
                  </td>
                  <td>
                    {editingUserId === user.usuario_id ? (
                      <InputText name="ci" value={editFormData.ci} onChange={handleEditChange} type="number" />
                    ) : (
                      user.ci
                    )}
                  </td>
                  <td>
                    {editingUserId === user.usuario_id ? (
                      <InputText name="telefono" value={editFormData.telefono} onChange={handleEditChange} />
                    ) : (
                      user.telefono
                    )}
                  </td>
                  <td>
                    {editingUserId === user.usuario_id ? (
                      <InputText name="rol" value={editFormData.rol} onChange={handleEditChange} />
                    ) : (
                      user.rol
                    )}
                  </td>
                  <td>
                    {editingUserId === user.usuario_id ? (
                      <>
                        <Button label="Guardar" icon="pi pi-check" className="p-button-success p-mr-2" onClick={saveEdit} />
                        <Button label="Cancelar" icon="pi pi-times" className="p-button-secondary" onClick={cancelEditing} />
                      </>
                    ) : (
                      <>
                        <Button icon="pi pi-pencil" className="p-button-rounded p-button-info p-mr-2" onClick={() => startEditing(user)} />
                        <Button icon="pi pi-trash" className="p-button-rounded p-button-danger" onClick={() => confirmDelete(user.usuario_id)} />
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default ManageUsers;
