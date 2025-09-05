import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import { Toast } from 'primereact/toast';

const API_BASE = 'http://localhost:5000/api';

const CatálogoCliente = () => {
  const [trajes, setTrajes] = useState([]);
  const [selectedTraje, setSelectedTraje] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [showReserva, setShowReserva] = useState(false);
  const toast = useRef(null);

  useEffect(() => {
    fetchCatalogo();
  }, []);

  const fetchCatalogo = async () => {
    const token = localStorage.getItem('token');
    try {
      const { data } = await axios.get(`${API_BASE}/catalogo`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTrajes(data);
    } catch {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el catálogo' });
    }
  };

  const openReserva = (traje) => {
    setSelectedTraje(traje);
    setCantidad(1);
    setShowReserva(true);
  };

  const reservar = async () => {
    const token = localStorage.getItem('token');
    try {
      await axios.post(`${API_BASE}/reservas`, {
        traje_id: selectedTraje.traje_id,
        cantidad_reservada: cantidad,
      }, { headers: { Authorization: `Bearer ${token}` } });
      toast.current.show({ severity: 'success', summary: 'Reservado', detail: 'Reserva exitosa' });
      setShowReserva(false);
      fetchCatalogo(); // refresca stock
    } catch (err) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: err.response?.data?.error || 'No se pudo reservar' });
    }
  };

  return (
    <div>
      <Toast ref={toast} />
      <h2>Catálogo de Trajes</h2>
      <table className="p-datatable">
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Talla</th>
            <th>Stock</th>
            <th>Precio</th>
            <th>Reservar</th>
          </tr>
        </thead>
        <tbody>
          {trajes.map(traje => (
            <tr key={traje.traje_id}>
              <td>{traje.nombre}</td>
              <td>{traje.talla}</td>
              <td>{traje.cantidad_disponible}</td>
              <td>Bs. {traje.precio}</td>
              <td>
                <Button label="Reservar" disabled={traje.cantidad_disponible <= 0}
                        onClick={() => openReserva(traje)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Dialog header="Reservar Traje"
              visible={showReserva}
              style={{ width: '400px' }}
              onHide={() => setShowReserva(false)}
              footer={<>
                <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={() => setShowReserva(false)} />
                <Button label="Reservar" icon="pi pi-check" onClick={reservar} />
              </>}
      >
        {selectedTraje &&
          <div>
            <h4>{selectedTraje.nombre} (Talla: {selectedTraje.talla})</h4>
            <p>Stock disponible: {selectedTraje.cantidad_disponible}</p>
            <InputNumber min={1}
                         max={selectedTraje.cantidad_disponible}
                         value={cantidad}
                         onValueChange={e => setCantidad(e.value)} />
          </div>
        }
      </Dialog>
    </div>
  );
};

export default CatálogoCliente;
