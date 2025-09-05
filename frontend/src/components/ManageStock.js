import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';

const API_BASE = 'http://localhost:5000/api/stock';

const ManageStock = ({ readOnly = false }) => {
  const [trajes, setTrajes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ nombre: '', talla: '', color: '' });
  const [showTrajeDialog, setShowTrajeDialog] = useState(false);
  const [editTrajeData, setEditTrajeData] = useState(null);

  // Prendas
  const [showPrendasDialog, setShowPrendasDialog] = useState(false);
  const [selectedTraje, setSelectedTraje] = useState(null);
  const [prendas, setPrendas] = useState([]);

  // Dialog prenda (alta/edición)
  const [showPrendaDialog, setShowPrendaDialog] = useState(false);
  const [editPrendaData, setEditPrendaData] = useState(null);

  const toast = useRef(null);

  // Configuración de axios con token si usas autenticación
  const api = useRef(axios.create({ baseURL: API_BASE }));
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) api.current.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }, []);

  // Buscar trajes
  const fetchTrajes = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.nombre) params.nombre = filters.nombre;
      if (filters.talla) params.talla = filters.talla;
      if (filters.color) params.color = filters.color;
      const response = params.nombre || params.talla || params.color
        ? await api.current.get('/search', { params })
        : await api.current.get('/');
      setTrajes(response.data);
    } catch (error) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudieron cargar los trajes', life: 5000 });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTrajes();
  }, []);

  const onFilterChange = e => setFilters({ ...filters, [e.target.name]: e.target.value });

  // --- CRUD TRAJE ---
  const openNewTrajeDialog = () => {
    setEditTrajeData({
      nombre: '',
      descripcion: '',
      talla: '',
      color: '',
      cantidad_disponible: 0,
      precio: 0,
      imagen: ''
    });
    setShowTrajeDialog(true);
  };

  const openEditTrajeDialog = (traje) => {
    setEditTrajeData({ ...traje });
    setShowTrajeDialog(true);
  };

  const validateTraje = (data) => {
    if (!data.nombre.trim()) throw new Error('El nombre es obligatorio');
    if (!data.talla.trim()) throw new Error('La talla es obligatoria');
    if (data.cantidad_disponible < 0) throw new Error('El stock no puede ser negativo');
    if (data.precio < 0) throw new Error('El precio no puede ser negativo');
  };

  const saveTraje = async () => {
    try {
      validateTraje(editTrajeData);
      if (editTrajeData.traje_id) {
        await api.current.put(`/${editTrajeData.traje_id}`, editTrajeData);
        toast.current.show({ severity: 'success', summary: 'Actualizado', detail: 'Traje actualizado', life: 2000 });
      } else {
        await api.current.post('/', editTrajeData);
        toast.current.show({ severity: 'success', summary: 'Creado', detail: 'Traje creado', life: 2000 });
      }
      setShowTrajeDialog(false);
      fetchTrajes();
    } catch (error) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: error.message, life: 5000 });
    }
  };

  const deleteTraje = async (id) => {
    if (!window.confirm('¿Seguro que deseas eliminar este traje?')) return;
    try {
      await api.current.delete(`/${id}`);
      toast.current.show({ severity: 'success', summary: 'Eliminado', detail: 'Traje eliminado', life: 2000 });
      fetchTrajes();
    } catch (error) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudo eliminar el traje', life: 5000 });
    }
  };

  // --- PRNDAS: CRUD desde el modal de prendas ---

  // Abrir modal prendas de un traje
  const showPrendas = (traje) => {
    setSelectedTraje(traje);
    setPrendas(traje.prendas || []);
    setShowPrendasDialog(true);
  };

  // Cargar prendas actualizadas después de crear/editar/eliminar
  const reloadPrendas = async () => {
    try {
      const response = await api.current.get(`/${selectedTraje.traje_id}`);
      setPrendas(response.data.prendas);
      fetchTrajes(); // refrescar stock
    } catch {
      setPrendas([]);
    }
  };

  // Nuevo prenda
  const openNewPrendaDialog = () => {
    setEditPrendaData({
      traje_id: selectedTraje.traje_id,
      nombre_prenda: '',
      descripcion: '',
      talla: '',
      cantidad_disponible: 0,
      estado: ''
    });
    setShowPrendaDialog(true);
  };

  // Editar prenda
  const openEditPrendaDialog = (prenda) => {
    setEditPrendaData({ ...prenda, traje_id: selectedTraje.traje_id });
    setShowPrendaDialog(true);
  };

  // Validación rápida de prenda
  const validatePrenda = (data) => {
    if (!data.nombre_prenda.trim()) throw new Error('El nombre es obligatorio');
    if (!data.talla.trim()) throw new Error('La talla es obligatoria');
    if (data.cantidad_disponible < 0) throw new Error('El stock no puede ser negativo');
    if (!data.estado.trim()) throw new Error('El estado es obligatorio');
  };

  // Guardar prenda (crear o editar)
  const savePrenda = async () => {
    try {
      validatePrenda(editPrendaData);
      if (editPrendaData.prenda_id) {
        await api.current.put(`/prendas/${editPrendaData.prenda_id}`, editPrendaData);
        toast.current.show({ severity: 'success', summary: 'Prenda actualizada', life: 2000 });
      } else {
        await api.current.post(`/${selectedTraje.traje_id}/prendas`, editPrendaData);
        toast.current.show({ severity: 'success', summary: 'Prenda creada', life: 2000 });
      }
      setShowPrendaDialog(false);
      reloadPrendas();
    } catch (error) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: error.message, life: 5000 });
    }
  };

  // Eliminar prenda
  const deletePrenda = async (prenda_id) => {
    if (!window.confirm('¿Eliminar esta prenda?')) return;
    try {
      await api.current.delete(`/prendas/${prenda_id}`);
      toast.current.show({ severity: 'success', summary: 'Prenda eliminada', life: 2000 });
      reloadPrendas();
    } catch {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudo eliminar', life: 5000 });
    }
  };

  // ---- UI principal ----
  return (
    <div>
      <Toast ref={toast} />

      <h2>Gestión de Trajes</h2>
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
        <InputText name="nombre" value={filters.nombre} onChange={onFilterChange} placeholder="Buscar por nombre" />
        <InputText name="talla" value={filters.talla} onChange={onFilterChange} placeholder="Filtrar por talla" />
        <InputText name="color" value={filters.color} onChange={onFilterChange} placeholder="Filtrar por color" />
        <Button label="Buscar" onClick={fetchTrajes} />
        {!readOnly && (
          <Button label="Nuevo Traje" onClick={openNewTrajeDialog} />
        )}
      </div>

      <DataTable value={trajes} loading={loading} paginator rows={10} dataKey="traje_id">
        <Column field="nombre" header="Nombre" sortable />
        <Column field="descripcion" header="Descripción" />
        <Column field="talla" header="Talla" sortable />
        <Column field="color" header="Color" sortable />
        <Column field="cantidad_disponible" header="Stock" sortable />
        <Column field="precio" header="Precio" sortable />
        <Column
          header="Prendas"
          body={rowData => (
            <Button label="Ver prendas" onClick={() => showPrendas(rowData)} />
          )}
        />
        <Column
          header="Acciones"
          body={rowData => (
            !readOnly && (
              <>
                <Button icon="pi pi-pencil" className="p-button-rounded p-button-success p-mr-2"
                  onClick={() => openEditTrajeDialog(rowData)} />
                <Button icon="pi pi-trash" className="p-button-rounded p-button-danger"
                  onClick={() => deleteTraje(rowData.traje_id)} />
              </>
            )
          )}
        />
      </DataTable>

      {/* Modal para crear/editar traje */}
      <Dialog header={editTrajeData?.traje_id ? "Editar Traje" : "Nuevo Traje"} visible={showTrajeDialog} style={{ width: '450px' }} onHide={() => setShowTrajeDialog(false)}>
        <div className="p-fluid">
          <label>Nombre</label>
          <InputText value={editTrajeData?.nombre || ''} onChange={e => setEditTrajeData({ ...editTrajeData, nombre: e.target.value })} />
          <label>Descripción</label>
          <InputText value={editTrajeData?.descripcion || ''} onChange={e => setEditTrajeData({ ...editTrajeData, descripcion: e.target.value })} />
          <label>Talla</label>
          <InputText value={editTrajeData?.talla || ''} onChange={e => setEditTrajeData({ ...editTrajeData, talla: e.target.value })} />
          <label>Color</label>
          <InputText value={editTrajeData?.color || ''} onChange={e => setEditTrajeData({ ...editTrajeData, color: e.target.value })} />
          <label>Stock inicial</label>
          <InputNumber value={editTrajeData?.cantidad_disponible || 0} onValueChange={e => setEditTrajeData({ ...editTrajeData, cantidad_disponible: e.value })} />
          <label>Precio</label>
          <InputNumber value={editTrajeData?.precio || 0} onValueChange={e => setEditTrajeData({ ...editTrajeData, precio: e.value })} />
          <label>Imagen (URL)</label>
          <InputText value={editTrajeData?.imagen || ''} onChange={e => setEditTrajeData({ ...editTrajeData, imagen: e.target.value })} />
          {!readOnly && (
            <Button label="Guardar" onClick={saveTraje} style={{ marginTop: '1rem' }} />
          )}
        </div>
      </Dialog>

      {/* Modal para mostrar y gestionar prendas */}
      <Dialog header={`Prendas del Traje: ${selectedTraje?.nombre || ''}`} visible={showPrendasDialog} style={{ width: '700px' }} onHide={() => setShowPrendasDialog(false)}>
        {!readOnly && (
          <Button label="Nueva Prenda" onClick={openNewPrendaDialog} style={{ marginBottom: '1rem' }} />
        )}
        <DataTable value={prendas} emptyMessage="Este traje no tiene prendas asociadas">
          <Column field="nombre_prenda" header="Nombre" />
          <Column field="descripcion" header="Descripción" />
          <Column field="talla" header="Talla" />
          <Column field="cantidad_disponible" header="Stock" />
          <Column field="estado" header="Estado" />
          <Column
            header="Acciones"
            body={rowData => (
              !readOnly && (
                <>
                  <Button icon="pi pi-pencil" className="p-button-rounded p-button-success p-mr-2"
                    onClick={() => openEditPrendaDialog(rowData)} />
                  <Button icon="pi pi-trash" className="p-button-rounded p-button-danger"
                    onClick={() => deletePrenda(rowData.prenda_id)} />
                </>
              )
            )}
          />
        </DataTable>
      </Dialog>

      {/* Modal para crear/editar prenda */}
      <Dialog header={editPrendaData?.prenda_id ? "Editar Prenda" : "Nueva Prenda"} visible={showPrendaDialog} style={{ width: '450px' }} onHide={() => setShowPrendaDialog(false)}>
        <div className="p-fluid">
          <label>Nombre</label>
          <InputText value={editPrendaData?.nombre_prenda || ''} onChange={e => setEditPrendaData({ ...editPrendaData, nombre_prenda: e.target.value })} />
          <label>Descripción</label>
          <InputText value={editPrendaData?.descripcion || ''} onChange={e => setEditPrendaData({ ...editPrendaData, descripcion: e.target.value })} />
          <label>Talla</label>
          <InputText value={editPrendaData?.talla || ''} onChange={e => setEditPrendaData({ ...editPrendaData, talla: e.target.value })} />
          <label>Cantidad Disponible</label>
          <InputNumber value={editPrendaData?.cantidad_disponible || 0} onValueChange={e => setEditPrendaData({ ...editPrendaData, cantidad_disponible: e.value })} />
          <label>Estado</label>
          <InputText value={editPrendaData?.estado || ''} onChange={e => setEditPrendaData({ ...editPrendaData, estado: e.target.value })} />
          {!readOnly && (
            <Button label="Guardar" onClick={savePrenda} style={{ marginTop: '1rem' }} />
          )}
        </div>
      </Dialog>
    </div>
  );
};

export default ManageStock;
