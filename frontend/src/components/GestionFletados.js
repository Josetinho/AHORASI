import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { Button } from 'primereact/button';
import { Calendar } from 'primereact/calendar';
import { Toast } from 'primereact/toast';
import { Dialog } from 'primereact/dialog';

const API_BASE = 'http://localhost:5000/api';

// Helper para normalizar
function normalize(val) {
  return (val || '').toString().toLowerCase().trim();
}

// Agrupa por nombre, para selección profesional
function agruparTrajes(trajes) {
  const mapa = {};
  for (const t of trajes) {
    const nombreKey = normalize(t.nombre);
    if (!mapa[nombreKey]) mapa[nombreKey] = [];
    mapa[nombreKey].push(t);
  }
  return Object.entries(mapa).map(([nombreKey, variantes]) => ({
    nombre: variantes[0]?.nombre || '',
    variantes,
    tallas: [...new Set(variantes.map(v => normalize(v.talla))).values()].filter(Boolean),
    colores: [...new Set(variantes.map(v => normalize(v.color))).values()].filter(Boolean),
    precio: variantes[0]?.precio ?? '',
  }));
}

function calcularMulta(fechaFletado, fechaDevolucion) {
  if (!fechaFletado) return 0;
  const parseDate = (s) => {
    if (!s) return null;
    if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) {
      const [d, m, y, h, min] = s.match(/\d+/g) || [];
      if (d && m && y && h !== undefined && min !== undefined)
        return new Date(`${y}-${m}-${d}T${h}:${min}:00`);
      return null;
    }
    return new Date(s);
  };
  const fletado = parseDate(fechaFletado);
  const devolucion = fechaDevolucion ? parseDate(fechaDevolucion) : new Date();
  if (!fletado || isNaN(fletado)) return 0;
  const diffMs = devolucion - fletado;
  const diffDias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDias <= 1) return 0;
  return (diffDias - 1) * 5;
}

// Formateo de fecha
function mostrarFechaBonita(fecha) {
  if (!fecha) return '-';
  if (/^\d{2}\/\d{2}\/\d{4}/.test(fecha)) return fecha;
  const d = new Date(fecha);
  if (isNaN(d.getTime())) return '-';
  const pad = (n) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const GestionFletados = () => {
  const [clientes, setClientes] = useState([]);
  const [trajes, setTrajes] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [selectedCliente, setSelectedCliente] = useState(null);
  const [fletadoTrajes, setFletadoTrajes] = useState([]);
  const [selectedGrupo, setSelectedGrupo] = useState(null);
  const [selectedTalla, setSelectedTalla] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedCantidad, setSelectedCantidad] = useState(1);

  const [garantia, setGarantia] = useState('');             // <-- NUEVO

  const [fletados, setFletados] = useState([]);
  const [selectedFecha, setSelectedFecha] = useState(null);
  const [estadoFilter, setEstadoFilter] = useState('');
  const [showDetalle, setShowDetalle] = useState(false);
  const [detalleFletado, setDetalleFletado] = useState(null);
  const [detalleCliente, setDetalleCliente] = useState(null); // <-- NUEVO

  const [showConfirmDevolucion, setShowConfirmDevolucion] = useState(false);
  const [rowDevolucion, setRowDevolucion] = useState(null);

  const [showMulta, setShowMulta] = useState(false);
  const [detalleMulta, setDetalleMulta] = useState(null);

  const toast = useRef(null);

  const apiFletado = axios.create({ baseURL: `${API_BASE}/fletados` });
  const apiUsers = axios.create({ baseURL: `${API_BASE}/users` });
  const apiStock = axios.create({ baseURL: `${API_BASE}/stock` });

  useEffect(() => {
    const token = localStorage.getItem('token');
    [apiFletado, apiUsers, apiStock].forEach(api => {
      if (token) api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    });
    fetchClientes();
    fetchTrajes();
    fetchFletados();
    // eslint-disable-next-line
  }, []);

  const fetchClientes = async () => {
    const { data } = await apiUsers.get('/clientes');
    setClientes(data);
  };

  const fetchTrajes = async () => {
    const { data } = await apiStock.get('/');
    setTrajes(data);
    setGrupos(agruparTrajes(data));
  };

  const fetchFletados = async () => {
    try {
      let params = {};
      if (selectedFecha) {
        const d = selectedFecha;
        params.fecha = `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
      }
      if (estadoFilter) params.estado = estadoFilter;
      const { data } = await apiFletado.get('/', { params });
      setFletados(data);
    } catch {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudieron cargar los fletados' });
    }
  };

  // --- Registro profesional de fletado
  const addTrajeToFletado = () => {
    if (!selectedGrupo || !selectedTalla || !selectedColor) return;
    const variante = selectedGrupo.variantes.find(v =>
      normalize(v.talla) === normalize(selectedTalla) &&
      normalize(v.color) === normalize(selectedColor)
    );
    if (!variante) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No existe esa combinación de talla y color para este traje.' });
      return;
    }
    const yaExiste = fletadoTrajes.find(t => t.traje_id === variante.traje_id);
    if (yaExiste) {
      toast.current.show({ severity: 'warn', summary: 'Ya agregado', detail: 'Este traje/variante ya está agregado.' });
      return;
    }
    if (selectedCantidad < 1 || selectedCantidad > variante.cantidad_disponible) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'Stock insuficiente' });
      return;
    }
    setFletadoTrajes([
      ...fletadoTrajes,
      {
        traje_id: variante.traje_id,
        nombre: variante.nombre,
        talla: variante.talla,
        color: variante.color,
        cantidad: selectedCantidad,
        precio: variante.precio,
        prendas: variante.prendas
      }
    ]);
    setSelectedGrupo(null);
    setSelectedTalla('');
    setSelectedColor('');
    setSelectedCantidad(1);
  };

  const removeTrajeFromFletado = (traje_id) => {
    setFletadoTrajes(fletadoTrajes.filter(t => t.traje_id !== traje_id));
  };

  const registrarFletado = async () => {
  if (!selectedCliente) { /* ... */ }
  if (fletadoTrajes.length === 0) { /* ... */ }

  try {
    // ÚNICO POST con los ítems
    await apiFletado.post('/', {
      usuario_id: selectedCliente.usuario_id,
      garantia,
      items: fletadoTrajes.map(t => ({
        traje_id: t.traje_id,
        cantidad: t.cantidad
      }))
    });

    toast.current.show({ severity: 'success', summary: 'Fletado registrado', life: 2200 });
    setSelectedCliente(null);
    setFletadoTrajes([]);
    setGarantia('');
    fetchFletados();
  } catch (e) {
    toast.current.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.error || 'No se pudo registrar', life: 3000 });
  }
};

  // --- Detalles y devolución ---
  const verReporteFletado = async (fletado_id) => {
    try {
      const { data } = await apiFletado.get(`/${fletado_id}`);
      setDetalleFletado(data);

      // Obtener datos completos del cliente desde la lista ya cargada
      setDetalleCliente(data.cliente_detalle || null);


      setShowDetalle(true);
    } catch {
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el detalle' });
    }
  };

  const confirmarDevolucion = (rowData) => {
    setRowDevolucion(rowData);
    setShowConfirmDevolucion(true);
  };

  const registrarDevolucion = async () => {
    try {
      await apiFletado.put(`/${rowDevolucion.fletado_id}/devolucion`);
      toast.current.show({ severity: 'success', summary: 'Devuelto', life: 1800 });
      setShowConfirmDevolucion(false);
      fetchFletados();
    } catch (e) {
      toast.current.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.error || 'No se pudo marcar devolución', life: 3000 });
    }
  };

  // --- Multa por atraso ---
  const mostrarMulta = row => {
    setDetalleMulta(row);
    setShowMulta(true);
  };

  return (
    <div>
      <Toast ref={toast} />
      <h2>Gestión de Fletados</h2>

      {/* Formulario profesional de registro */}
      <div style={{
        background: '#fff', borderRadius: 16, boxShadow: '0 2px 8px #0001',
        padding: '2rem', marginBottom: '2rem', maxWidth: 900
      }}>
        <h3>Registrar nuevo fletado</h3>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 250 }}>
            <label>Cliente</label>
            <Dropdown
              value={selectedCliente}
              options={clientes.map(c => ({
                label: `${c.nombre} ${c.apellido} (${c.ci})`,
                value: c
              }))}
              onChange={e => setSelectedCliente(e.value)}
              placeholder="Seleccionar cliente"
              style={{ width: '100%' }}
              filter
              showClear
            />
          </div>
          <div style={{ minWidth: 350 }}>
            <label>Agregar traje</label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Dropdown
                value={selectedGrupo}
                options={grupos.map(g => ({ label: g.nombre, value: g }))}
                onChange={e => { setSelectedGrupo(e.value); setSelectedTalla(''); setSelectedColor(''); setSelectedCantidad(1); }}
                placeholder="Traje"
                style={{ width: 160 }}
                filter
              />
              <Dropdown
                value={selectedTalla}
                options={selectedGrupo ? selectedGrupo.tallas.map(t => ({ label: t.toUpperCase(), value: t })) : []}
                onChange={e => { setSelectedTalla(e.value); setSelectedColor(''); setSelectedCantidad(1); }}
                placeholder="Talla"
                style={{ width: 90 }}
                disabled={!selectedGrupo}
              />
              <Dropdown
                value={selectedColor}
                options={selectedGrupo && selectedTalla ?
                  [...new Set(selectedGrupo.variantes.filter(v => normalize(v.talla) === normalize(selectedTalla)).map(v => v.color && v.color.trim()).filter(Boolean))]
                  .map(c => ({ label: c, value: c })) : []}
                onChange={e => { setSelectedColor(e.value); setSelectedCantidad(1); }}
                placeholder="Color"
                style={{ width: 90 }}
                disabled={!selectedGrupo || !selectedTalla}
              />
              <InputText
                type="number"
                min={1}
                max={
                  selectedGrupo && selectedTalla && selectedColor ?
                    (selectedGrupo.variantes.find(v => normalize(v.talla) === normalize(selectedTalla) && normalize(v.color) === normalize(selectedColor))?.cantidad_disponible || 1)
                    : 1
                }
                value={selectedCantidad}
                onChange={e => setSelectedCantidad(Number(e.target.value))}
                placeholder="Cantidad"
                style={{ width: 80 }}
                disabled={!selectedGrupo || !selectedTalla || !selectedColor}
              />
              <Button label="Agregar" onClick={addTrajeToFletado} disabled={!selectedGrupo || !selectedTalla || !selectedColor} />
            </div>
          </div>
        </div>

        {selectedGrupo && selectedTalla && selectedColor && (
          <div style={{ marginTop: 8 }}>
            <small style={{ color: '#777' }}>
              Stock disponible:&nbsp;
              <b>{selectedGrupo.variantes.find(v => normalize(v.talla) === normalize(selectedTalla) && normalize(v.color) === normalize(selectedColor))?.cantidad_disponible || 0}</b>
              {selectedGrupo.variantes.find(v => normalize(v.talla) === normalize(selectedTalla) && normalize(v.color) === normalize(selectedColor))?.prendas?.length > 0 &&
                <>
                  <br />Prendas del traje:
                  <ul>
                    {selectedGrupo.variantes.find(v => normalize(v.talla) === normalize(selectedTalla) && normalize(v.color) === normalize(selectedColor))?.prendas.map(p =>
                      <li key={p.prenda_id}>{p.nombre_prenda} (stock: {p.cantidad_disponible})</li>
                    )}
                  </ul>
                </>
              }
            </small>
          </div>
        )}

        {fletadoTrajes.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <b>Trajes seleccionados para este fletado:</b>
            <table style={{ width: '100%', marginTop: 8 }}>
              <thead>
                <tr style={{ background: '#f4f4f4' }}>
                  <th>Traje</th>
                  <th>Talla</th>
                  <th>Color</th>
                  <th>Cantidad</th>
                  <th>Prendas</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {fletadoTrajes.map(t => (
                  <tr key={t.traje_id}>
                    <td>{t.nombre}</td>
                    <td>{t.talla}</td>
                    <td>{t.color}</td>
                    <td>{t.cantidad}</td>
                    <td>{t.prendas?.map(p => p.nombre_prenda).join(', ')}</td>
                    <td>
                      <Button icon="pi pi-times" className="p-button-danger p-button-rounded p-button-sm"
                        onClick={() => removeTrajeFromFletado(t.traje_id)} tooltip="Quitar" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* NUEVO: campo Garantía encima del botón */}
        <div style={{ marginTop: 16, maxWidth: 420 }}>
          <label>Garantía</label>
          <InputText
            value={garantia}
            onChange={(e) => setGarantia(e.target.value)}
            placeholder="Ej: Carnet original, Bs. 100, etc."
            style={{ width: '100%' }}
          />
        </div>

        <Button
          label="Registrar fletado"
          icon="pi pi-check"
          style={{ marginTop: 16 }}
          onClick={registrarFletado}
        />
      </div>

      {/* Filtros de tabla */}
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
        <Calendar value={selectedFecha} onChange={e => setSelectedFecha(e.value)} placeholder="Filtrar por fecha" dateFormat="dd/mm/yy" />
        <Dropdown
          value={estadoFilter}
          options={[{label: 'Todos', value: ''}, {label: 'Pendiente', value: 'pendiente'}, {label: 'Devuelto', value: 'devuelto'}]}
          onChange={e => setEstadoFilter(e.value)}
          placeholder="Estado"
        />
        <Button label="Buscar" onClick={fetchFletados} />
      </div>

      {/* Tabla de fletados */}
      <DataTable value={fletados} paginator rows={10} loading={false} dataKey="fletado_id">
        <Column field="cliente" header="Cliente" />
        <Column field="traje" header="Traje" />
        <Column field="cantidad_fletada" header="Cantidad" />
        <Column field="fecha_fletado" header="Fletado" />
        <Column field="fecha_devolucion" header="Devolución" />
        <Column
          field="estado"
          header="Estado"
          body={rowData => (
            <span style={{
              color: rowData.estado === 'pendiente' ? '#FFA726' : '#388E3C',
              fontWeight: 'bold',
            }}>
              {rowData.estado === 'pendiente' ? 'Pendiente' : 'Devuelto'}
            </span>
          )}
        />
        <Column
          header="Acciones"
          body={rowData => {
            const multa = rowData.estado === 'pendiente'
              ? calcularMulta(rowData.fecha_fletado, null)
              : calcularMulta(rowData.fecha_fletado, rowData.fecha_devolucion);
            return (
              <div style={{ display: 'flex', gap: 6 }}>
                {rowData.estado === 'pendiente' && (
                  <Button
                    label="Devolución"
                    icon="pi pi-refresh"
                    className="p-button-warning p-button-sm"
                    onClick={() => confirmarDevolucion(rowData)}
                  />
                )}
                <Button
                  icon="pi pi-eye"
                  className="p-button-info p-button-sm"
                  tooltip="Detalles"
                  onClick={() => verReporteFletado(rowData.fletado_id)}
                />
                {rowData.estado === 'pendiente' && multa > 0 && (
                  <Button
                    label="Ver Multa"
                    icon="pi pi-exclamation-triangle"
                    className="p-button-danger p-button-sm"
                    style={{ fontWeight: 'bold' }}
                    onClick={() => mostrarMulta(rowData)}
                  />
                )}
              </div>
            );
          }}
        />
      </DataTable>

      {/* Dialog: Detalle de fletado */}
      <Dialog header="Detalle de Fletado" visible={showDetalle} style={{ width: '520px' }} onHide={() => setShowDetalle(false)}>
        {detalleFletado ? (
          <div style={{ lineHeight: 1.7 }}>
            {/* Cliente: datos completos */}
            <div>
              <b>Cliente:</b><br/>
              {detalleCliente ? (
                <>
                  {detalleCliente.nombre} {detalleCliente.apellido}<br/>
                  CI: {detalleCliente.ci}{detalleCliente.telefono ? ` — Tel: ${detalleCliente.telefono}` : '' }
                </>
              ) : (
                <>{detalleFletado.cliente}</>
              )}
            </div>

            {/* Garantía */}
            <p><b>Garantía:</b> {detalleFletado.garantia || '-'}</p>

            {detalleFletado.trajes ? (
              <div>
                <b>Trajes:</b>
                <ul>
                  {detalleFletado.trajes.map((tr, idx) => (
                    <li key={idx}>
                      <b>{tr.nombre}</b> | Talla: {tr.talla} | Color: {tr.color} | Cantidad: {tr.cantidad} <br />
                      Prendas: {tr.prendas?.join(', ') || 'Sin prendas'}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <p><b>Traje:</b> {detalleFletado.traje}</p>
                <p><b>Prendas:</b> {detalleFletado.prendas && detalleFletado.prendas.length ? detalleFletado.prendas.join(', ') : 'Sin prendas'}</p>
                <p><b>Cantidad:</b> {detalleFletado.cantidad_fletada}</p>
              </>
            )}
            <p><b>Precio total:</b> Bs. {detalleFletado.precio_total}</p>
            <p><b>Fecha fletado:</b> {mostrarFechaBonita(detalleFletado.fecha_fletado)}</p>
            <p><b>Fecha devolución:</b> {mostrarFechaBonita(detalleFletado.fecha_devolucion)}</p>
            <p><b>Estado:</b> {detalleFletado.estado === 'pendiente' ? 'Pendiente' : 'Devuelto'}</p>
          </div>
        ) : (
          <p>Cargando...</p>
        )}
      </Dialog>

      {/* Confirmación de devolución */}
      <Dialog
        header="Confirmar devolución"
        visible={showConfirmDevolucion}
        onHide={() => setShowConfirmDevolucion(false)}
        footer={
          <>
            <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={() => setShowConfirmDevolucion(false)} />
            <Button label="Confirmar devolución" icon="pi pi-check" className="p-button-success"
              onClick={registrarDevolucion} />
          </>
        }
      >
        {rowDevolucion &&
          <div>
            ¿Seguro que deseas registrar la devolución del fletado de<br />
            <b>{rowDevolucion.cliente}</b> — <b>{rowDevolucion.traje}</b> — Cantidad: <b>{rowDevolucion.cantidad_fletada}</b>?
          </div>
        }
      </Dialog>

      {/* Dialog: Multa por atraso */}
      <Dialog
        header="Detalle de Multa por atraso"
        visible={showMulta}
        style={{ width: 380 }}
        onHide={() => setShowMulta(false)}
        footer={<Button label="Cerrar" onClick={() => setShowMulta(false)} />}
      >
        {detalleMulta && (
          <div style={{ fontSize: 17, color: "#b22222" }}>
            <p><b>Cliente:</b> {detalleMulta.cliente}</p>
            <p><b>Traje:</b> {detalleMulta.traje}</p>
            <p>
              <b>Fecha fletado:</b> {mostrarFechaBonita(detalleMulta.fecha_fletado)}<br />
              <b>Días de atraso:</b> {
                Math.max(0, Math.floor((new Date() - new Date(detalleMulta.fecha_fletado)) / (1000 * 60 * 60 * 24)) - 1)
              }
            </p>
            <p style={{ fontWeight: "bold", fontSize: 21 }}>
              Multa total a pagar: Bs. {calcularMulta(detalleMulta.fecha_fletado, null)}
            </p>
            <small>La multa es de Bs. 5 por cada día de atraso luego de las 24 horas.</small>
          </div>
        )}
      </Dialog>
    </div>
  );
};

export default GestionFletados;
