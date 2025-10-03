// src/components/GestionFletados.js
import React, { useEffect, useState, useRef, useMemo } from 'react';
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

// Helpers
const normalize = (val) => (val || '').toString().toLowerCase().trim();

function agruparTrajes(trajes) {
  const mapa = {};
  for (const t of trajes) {
    const key = normalize(t.nombre);
    if (!mapa[key]) mapa[key] = [];
    mapa[key].push(t);
  }
  return Object.entries(mapa).map(([_, variantes]) => ({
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
  const [grupos, setGrupos] = useState([]);
  const [selectedCliente, setSelectedCliente] = useState(null);
  const [fletadoTrajes, setFletadoTrajes] = useState([]);
  const [selectedGrupo, setSelectedGrupo] = useState(null);
  const [selectedTalla, setSelectedTalla] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedCantidad, setSelectedCantidad] = useState(1);
  const [garantia, setGarantia] = useState('');

  const [fletados, setFletados] = useState([]);
  const [selectedFecha, setSelectedFecha] = useState(null);
  const [estadoFilter, setEstadoFilter] = useState('');

  const [clienteQuery, setClienteQuery] = useState(''); // 🔎 nuevo orden
  const [showForm, setShowForm] = useState(false);

  const [showDetalle, setShowDetalle] = useState(false);
  const [detalleFletado, setDetalleFletado] = useState(null);
  const [detalleCliente, setDetalleCliente] = useState(null);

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

    const onVisible = () => { if (document.visibilityState === 'visible') fetchFletados(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line
  }, []);

  const fetchClientes = async () => {
    const { data } = await apiUsers.get('/clientes');
    setClientes(data);
  };

  const fetchTrajes = async () => {
    const { data } = await apiStock.get('/');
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
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'No se pudieron cargar los fletados' });
    }
  };

  // Filtro dinámico local por cliente (nombre o CI)
  const listaFiltrada = useMemo(() => {
    const q = normalize(clienteQuery);
    if (!q) return fletados;
    return (fletados || []).filter((row) => {
      const cliente = normalize(row.cliente);
      const ci = normalize(row.ci || row.cliente_ci || '');
      return cliente.includes(q) || ci.includes(q);
    });
  }, [fletados, clienteQuery]);

  // --- Form registrar fletado (modal) ---
  const addTrajeToFletado = () => {
    if (!selectedGrupo || !selectedTalla || !selectedColor) return;
    const variante = selectedGrupo.variantes.find(v =>
      normalize(v.talla) === normalize(selectedTalla) &&
      normalize(v.color) === normalize(selectedColor)
    );
    if (!variante) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'No existe esa combinación.' });
      return;
    }
    if (fletadoTrajes.some(t => t.traje_id === variante.traje_id)) {
      toast.current?.show({ severity: 'warn', summary: 'Ya agregado', detail: 'Este traje ya está agregado.' });
      return;
    }
    if (selectedCantidad < 1 || selectedCantidad > variante.cantidad_disponible) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'Stock insuficiente' });
      return;
    }
    setFletadoTrajes(prev => [...prev, {
      traje_id: variante.traje_id,
      nombre: variante.nombre,
      talla: variante.talla,
      color: variante.color,
      cantidad: selectedCantidad,
      precio: variante.precio,
      prendas: variante.prendas
    }]);
    setSelectedGrupo(null);
    setSelectedTalla('');
    setSelectedColor('');
    setSelectedCantidad(1);
  };

  const removeTrajeFromFletado = (traje_id) => {
    setFletadoTrajes(prev => prev.filter(t => t.traje_id !== traje_id));
  };

  const registrarFletado = async () => {
    if (!selectedCliente) {
      toast.current?.show({ severity: 'warn', summary: 'Cliente', detail: 'Selecciona un cliente' }); return;
    }
    if (fletadoTrajes.length === 0) {
      toast.current?.show({ severity: 'warn', summary: 'Trajes', detail: 'Agrega al menos un traje' }); return;
    }
    try {
      await apiFletado.post('/', {
        usuario_id: selectedCliente.usuario_id,
        garantia,
        items: fletadoTrajes.map(t => ({ traje_id: t.traje_id, cantidad: t.cantidad }))
      });
      toast.current?.show({ severity: 'success', summary: 'Fletado registrado', life: 2200 });
      setSelectedCliente(null);
      setFletadoTrajes([]);
      setGarantia('');
      setShowForm(false);
      fetchFletados();
    } catch (e) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.error || 'No se pudo registrar', life: 3000 });
    }
  };

  // --- Detalle / devolución ---
  const verReporteFletado = async (fletado_id) => {
    try {
      const { data } = await apiFletado.get(`/${fletado_id}`);
      setDetalleFletado(data);
      setDetalleCliente(data.cliente_detalle || null);
      setShowDetalle(true);
    } catch {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el detalle' });
    }
  };
  const confirmarDevolucion = (row) => { setRowDevolucion(row); setShowConfirmDevolucion(true); };
  const registrarDevolucion = async () => {
    try {
      await apiFletado.put(`/${rowDevolucion.fletado_id}/devolucion`);
      toast.current?.show({ severity: 'success', summary: 'Devuelto', life: 1800 });
      setShowConfirmDevolucion(false);
      fetchFletados();
    } catch (e) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: e.response?.data?.error || 'No se pudo marcar devolución', life: 3000 });
    }
  };

  // Multa (para pendientes)
  const mostrarMulta = (row) => { setDetalleMulta(row); setShowMulta(true); };

  return (
    <div>
      <Toast ref={toast} />
      <h2>Gestión de Fletados</h2>

      {/* wrapper más ancho para filtros + tabla */}
      <div style={{ maxWidth: 1400, margin: '0 auto' }}>
        {/* Barra de filtros (reordenada) */}
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <Calendar
            value={selectedFecha}
            onChange={e => setSelectedFecha(e.value)}
            placeholder="Filtrar por fecha"
            dateFormat="dd/mm/yy"
          />

          {/* 🔎 AHORA entre fecha y estado */}
          <span className="p-input-icon-left">
            <InputText
              value={clienteQuery}
              onChange={(e) => setClienteQuery(e.target.value)}
              placeholder="Buscar cliente (nombre o CI)"
              style={{ minWidth: 280 }}
            />
          </span>

          <Dropdown
            value={estadoFilter}
            options={[{label: 'Todos', value: ''}, {label: 'Pendiente', value: 'pendiente'}, {label: 'Devuelto', value: 'devuelto'}]}
            onChange={e => setEstadoFilter(e.value)}
            placeholder="Estado"
            style={{ minWidth: 140 }}
          />

          <Button label="Buscar" onClick={fetchFletados} />

          {/* Botón verde abrir formulario */}
          <Button
            label="Registrar fletado"
            icon="pi pi-plus"
            className="p-button-success"
            onClick={() => setShowForm(true)}
          />
        </div>

        {/* Tabla (más ancha) */}
        <DataTable
          value={listaFiltrada}
          paginator
          rows={10}
          loading={false}
          dataKey="fletado_id"
          responsiveLayout="scroll"
          style={{ width: '100%' }}
        >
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
            headerStyle={{ width: '300px', whiteSpace: 'nowrap' }}  // ⬅️ más espacio
            bodyStyle={{ whiteSpace: 'nowrap' }}                    // ⬅️ no hacer salto de línea
            body={rowData => {
              const multa = rowData.estado === 'pendiente'
                ? calcularMulta(rowData.fecha_fletado, null)
                : calcularMulta(rowData.fecha_fletado, rowData.fecha_devolucion);
              return (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'nowrap' }}>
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
      </div>

      {/* ───────────────────────────── MODALES ───────────────────────────── */}

      {/* Modal: Registrar nuevo fletado */}
      <Dialog
        header="Registrar nuevo fletado"
        visible={showForm}
        style={{ width: 'min(92vw, 900px)' }}
        onHide={() => setShowForm(false)}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button label="Cancelar" className="p-button-text" onClick={() => setShowForm(false)} />
            <Button label="Registrar fletado" icon="pi pi-check" className="p-button-success" onClick={registrarFletado} />
          </div>
        }
      >
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 250 }}>
            <label>Cliente</label>
            <Dropdown
              value={selectedCliente}
              options={clientes.map(c => ({ label: `${c.nombre} ${c.apellido} (${c.ci})`, value: c }))}
              onChange={e => setSelectedCliente(e.value)}
              placeholder="Seleccionar cliente"
              style={{ width: '100%' }}
              filter
              showClear
            />
          </div>

          <div style={{ minWidth: 350 }}>
            <label>Agregar traje</label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <Dropdown
                value={selectedGrupo}
                options={grupos.map(g => ({ label: g.nombre, value: g }))}
                onChange={e => { setSelectedGrupo(e.value); setSelectedTalla(''); setSelectedColor(''); setSelectedCantidad(1); }}
                placeholder="Traje"
                style={{ width: 180 }}
                filter
              />
              <Dropdown
                value={selectedTalla}
                options={selectedGrupo ? selectedGrupo.tallas.map(t => ({ label: t.toUpperCase(), value: t })) : []}
                onChange={e => { setSelectedTalla(e.value); setSelectedColor(''); setSelectedCantidad(1); }}
                placeholder="Talla"
                style={{ width: 100 }}
                disabled={!selectedGrupo}
              />
              <Dropdown
                value={selectedColor}
                options={selectedGrupo && selectedTalla ?
                  [...new Set(selectedGrupo.variantes
                    .filter(v => normalize(v.talla) === normalize(selectedTalla))
                    .map(v => v.color && v.color.trim())
                    .filter(Boolean))]
                    .map(c => ({ label: c, value: c })) : []}
                onChange={e => { setSelectedColor(e.value); setSelectedCantidad(1); }}
                placeholder="Color"
                style={{ width: 120 }}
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
                style={{ width: 100 }}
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
            </small>
          </div>
        )}

        {fletadoTrajes.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <b>Trajes seleccionados para este fletado:</b>
            <table style={{ width: '100%', marginTop: 8 }}>
              <thead>
                <tr style={{ background: '#f4f4f4' }}>
                  <th>Traje</th><th>Talla</th><th>Color</th><th>Cantidad</th><th>Prendas</th><th></th>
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

        <div style={{ marginTop: 16, maxWidth: 420 }}>
          <label>Garantía</label>
          <InputText value={garantia} onChange={(e) => setGarantia(e.target.value)} placeholder="Ej: Carnet original, Bs. 100, etc." style={{ width: '100%' }} />
        </div>
      </Dialog>

      {/* Confirmación de devolución */}
      <Dialog
        header="Confirmar devolución"
        visible={showConfirmDevolucion}
        onHide={() => setShowConfirmDevolucion(false)}
        footer={
          <>
            <Button label="Cancelar" icon="pi pi-times" className="p-button-text" onClick={() => setShowConfirmDevolucion(false)} />
            <Button label="Confirmar devolución" icon="pi pi-check" className="p-button-success" onClick={registrarDevolucion} />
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

      {/* Detalle de fletado */}
      <Dialog header="Detalle de Fletado" visible={showDetalle} style={{ width: '520px' }} onHide={() => setShowDetalle(false)}>
        {detalleFletado ? (
          <div style={{ lineHeight: 1.7 }}>
            <div>
              <b>Cliente:</b><br/>
              {detalleCliente ? (
                <>
                  {detalleCliente.nombre} {detalleCliente.apellido}<br/>
                  CI: {detalleCliente.ci}{detalleCliente.telefono ? ` — Tel: ${detalleCliente.telefono}` : '' }
                </>
              ) : <>{detalleFletado.cliente}</>}
            </div>
            <p><b>Garantía:</b> {detalleFletado.garantia || '-'}</p>
            <p><b>Precio total:</b> Bs. {detalleFletado.precio_total}</p>
            <p><b>Fecha fletado:</b> {mostrarFechaBonita(detalleFletado.fecha_fletado)}</p>
            <p><b>Fecha devolución:</b> {mostrarFechaBonita(detalleFletado.fecha_devolucion)}</p>
            <p><b>Estado:</b> {detalleFletado.estado === 'pendiente' ? 'Pendiente' : 'Devuelto'}</p>
            {detalleFletado.estado === 'devuelto' && (() => {
              const multa = calcularMulta(detalleFletado.fecha_fletado, detalleFletado.fecha_devolucion);
              return <p><b>Multa:</b> {multa > 0 ? `Bs. ${multa}` : 'Sin multa'}</p>;
            })()}
          </div>
        ) : <p>Cargando...</p>}
      </Dialog>

      {/* Multa (pendientes) */}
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
            <p><b>Fecha fletado:</b> {mostrarFechaBonita(detalleMulta.fecha_fletado)}</p>
            <p style={{ fontWeight: "bold", fontSize: 21 }}>
              Multa total a pagar: Bs. {calcularMulta(detalleMulta.fecha_fletado, null)}
            </p>
            <small>La multa es de Bs. 5 por día luego de las 24 horas.</small>
          </div>
        )}
      </Dialog>
    </div>
  );
};

export default GestionFletados;
