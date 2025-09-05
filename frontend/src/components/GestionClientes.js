import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';

const API_BASE = 'http://localhost:5000/api/users';

const GestionClientes = () => {
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [globalFilter, setGlobalFilter] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const [editCliente, setEditCliente] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    ci: '',
    telefono: '',
    contraseña: '',
    rol: 'cliente'
  });
  const toast = useRef(null);

  // Axios instancia con token
  const api = useRef(axios.create({ baseURL: API_BASE }));
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) api.current.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }, []);

  useEffect(() => {
    fetchClientes();
  }, []);

  const fetchClientes = async () => {
    setLoading(true);
    try {
      const response = await api.current.get('/clientes');
      setClientes(response.data || []);
    } catch (error) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudieron cargar los clientes', life: 4000 });
    }
    setLoading(false);
  };

  // ----- CRUD -----
  const openNewDialog = () => {
    setEditCliente(null);
    setFormData({ nombre: '', apellido: '', ci: '', telefono: '', contraseña: '', rol: 'cliente' });
    setShowDialog(true);
  };

  const openEditDialog = (cliente) => {
    setEditCliente(cliente);
    setFormData({ ...cliente, contraseña: '' });
    setShowDialog(true);
  };

  const hideDialog = () => {
    setShowDialog(false);
    setEditCliente(null);
    setFormData({ nombre: '', apellido: '', ci: '', telefono: '', contraseña: '', rol: 'cliente' });
  };

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const saveCliente = async () => {
    try {
      if (!formData.nombre || !formData.apellido || !formData.ci) {
        toast.current.show({ severity: 'warn', summary: 'Campos requeridos', detail: 'Completa los campos obligatorios', life: 3500 });
        return;
      }
      if (editCliente) {
        // EDITAR
        await api.current.put(`/${editCliente.usuario_id}`, {
          nombre: formData.nombre,
          apellido: formData.apellido,
          ci: formData.ci,
          telefono: formData.telefono,
          rol: 'cliente'
        });
        toast.current.show({ severity: 'success', summary: 'Cliente actualizado', life: 2500 });
      } else {
        // NUEVO
        await api.current.post('/register', formData);
        toast.current.show({ severity: 'success', summary: 'Cliente registrado', life: 2500 });
      }
      hideDialog();
      fetchClientes();
    } catch (error) {
      const msg = error.response?.data?.error || 'No se pudo guardar el cliente';
      toast.current.show({ severity: 'error', summary: 'Error', detail: msg, life: 4000 });
    }
  };

  const confirmDeleteCliente = async (cliente) => {
    if (!window.confirm(`¿Eliminar a ${cliente.nombre} ${cliente.apellido}?`)) return;
    try {
      await api.current.delete(`/${cliente.usuario_id}`);
      toast.current.show({ severity: 'success', summary: 'Cliente eliminado', life: 2500 });
      fetchClientes();
    } catch (error) {
      const msg = error.response?.data?.error || 'No se pudo eliminar el cliente';
      toast.current.show({ severity: 'error', summary: 'Error', detail: msg, life: 4000 });
    }
  };

  // ----- Render -----
  return (
    <div>
      <Toast ref={toast} />

      <h2>Gestión de Clientes</h2>
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'center' }}>
        <InputText
          placeholder="Buscar por nombre, apellido o CI"
          value={globalFilter}
          onChange={e => setGlobalFilter(e.target.value)}
        />
        <Button label="Nuevo cliente" icon="pi pi-plus" onClick={openNewDialog} />
      </div>

      <DataTable
        value={clientes}
        loading={loading}
        paginator rows={10}
        dataKey="usuario_id"
        globalFilter={globalFilter}
        filterDisplay="row"
        emptyMessage="No se encontraron clientes"
        className="p-datatable-sm"
      >
        <Column field="nombre" header="Nombre" sortable />
        <Column field="apellido" header="Apellido" sortable />
        <Column field="ci" header="CI" sortable />
        <Column field="telefono" header="Teléfono" sortable />
        <Column
          header="Acciones"
          body={rowData => (
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                icon="pi pi-pencil"
                className="p-button-rounded p-button-success p-button-text"
                onClick={() => openEditDialog(rowData)}
                tooltip="Editar"
              />
              <Button
                icon="pi pi-trash"
                className="p-button-rounded p-button-danger p-button-text"
                onClick={() => confirmDeleteCliente(rowData)}
                tooltip="Eliminar"
              />
            </div>
          )}
        />
      </DataTable>

      <Dialog
        header={editCliente ? "Editar Cliente" : "Nuevo Cliente"}
        visible={showDialog}
        style={{ width: '400px' }}
        onHide={hideDialog}
        footer={
          <div>
            <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={hideDialog} />
            <Button label="Guardar" icon="pi pi-check" onClick={saveCliente} />
          </div>
        }
      >
        <div className="p-fluid">
          <label>Nombre*</label>
          <InputText name="nombre" value={formData.nombre} onChange={handleChange} />
          <label>Apellido*</label>
          <InputText name="apellido" value={formData.apellido} onChange={handleChange} />
          <label>CI*</label>
          <InputText name="ci" value={formData.ci} onChange={handleChange} />
          <label>Teléfono</label>
          <InputText name="telefono" value={formData.telefono} onChange={handleChange} />
          {!editCliente && (
            <>
              <label>Contraseña*</label>
              <InputText name="contraseña" value={formData.contraseña} type="password" onChange={handleChange} />
            </>
          )}
        </div>
      </Dialog>
    </div>
  );
};

export default GestionClientes;
