import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import { InputText } from 'primereact/inputtext';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API_BASE = 'http://localhost:5000/api';

const periodos = [
  { label: 'Hoy', value: 'hoy' },
  { label: 'Este mes', value: 'mes' },
  { label: 'Este año', value: 'año' },
  { label: 'Personalizado', value: 'personalizado' },
];

const estados = [
  { label: 'Todos', value: 'todos' },
  { label: 'Devuelto', value: 'devuelto' },
  { label: 'Pendiente', value: 'pendiente' },
];

const agrupaciones = [
  { label: 'Por día', value: 'day' },
  { label: 'Por mes', value: 'month' },
  { label: 'Por año', value: 'year' },
];

function rango(periodo, fechas = {}) {
  const hoy = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  if (periodo === 'hoy') {
    const d = `${hoy.getFullYear()}-${pad(hoy.getMonth()+1)}-${pad(hoy.getDate())}`;
    return { desde: d, hasta: d };
  }
  if (periodo === 'mes') {
    const d1 = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const d2 = new Date(hoy.getFullYear(), hoy.getMonth()+1, 0);
    return {
      desde: `${d1.getFullYear()}-${pad(d1.getMonth()+1)}-01`,
      hasta: `${d2.getFullYear()}-${pad(d2.getMonth()+1)}-${pad(d2.getDate())}`,
    };
  }
  if (periodo === 'año') {
    return { desde: `${hoy.getFullYear()}-01-01`, hasta: `${hoy.getFullYear()}-12-31` };
  }
  if (periodo === 'personalizado' && fechas.desde && fechas.hasta) {
    return {
      desde: fechas.desde.toISOString().split('T')[0],
      hasta: fechas.hasta.toISOString().split('T')[0],
    };
  }
  return {};
}

function fmtFecha(d) {
  if (!d) return '-';
  const date = new Date(d);
  if (isNaN(date)) return d;
  const p = (n) => String(n).padStart(2, '0');
  return `${p(date.getDate())}/${p(date.getMonth()+1)}/${date.getFullYear()} ${p(date.getHours())}:${p(date.getMinutes())}`;
}

export default function ReporteIngresos() {
  const toast = useRef(null);

  // filtros
  const [periodo, setPeriodo] = useState('mes');
  const [estado, setEstado] = useState('todos');
  const [groupBy, setGroupBy] = useState('day');
  const [fechaDesde, setFechaDesde] = useState(null);
  const [fechaHasta, setFechaHasta] = useState(null);

  // cliente (catálogo + búsqueda)
  const [clientes, setClientes] = useState([]);
  const [buscaCliente, setBuscaCliente] = useState('');
  const [clienteSel, setClienteSel] = useState(null);

  // datos
  const [rows, setRows] = useState([]);
  const [serie, setSerie] = useState([]);
  const [resumen, setResumen] = useState({ operaciones:0, cantidad_total:0, monto_total:0, monto_pendiente:0, monto_devuelto:0 });
  const [loading, setLoading] = useState(false);

  // carga catálogo de clientes
  useEffect(() => {
    const api = axios.create({ baseURL: `${API_BASE}/users` });
    const token = localStorage.getItem('token');
    if (token) api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    (async () => {
      try {
        const { data } = await api.get('/clientes');
        setClientes(Array.isArray(data) ? data : []);
      } catch {
        // no bloquear reporte si falla
      }
    })();
  }, []);

  // auto-fetch (cuando no es personalizado, o cambian filtros)
  useEffect(() => {
    if (periodo !== 'personalizado') fetchData();
    // eslint-disable-next-line
  }, [periodo, estado, groupBy, clienteSel]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = {};
      const r = rango(periodo, { desde: fechaDesde, hasta: fechaHasta });
      if (r.desde) params.desde = r.desde;
      if (r.hasta) params.hasta = r.hasta;
      if (estado) params.estado = estado;
      if (groupBy) params.group_by = groupBy;
      if (clienteSel?.usuario_id) params.usuario_id = clienteSel.usuario_id;

      const { data } = await axios.get(`${API_BASE}/reports/ingresos`, { params });

      // soportar backend viejo (array) o nuevo ({rows, serie, resumen})
      if (Array.isArray(data)) {
        setRows(data);
        setSerie([]);
        setResumen({
          operaciones: data.length,
          cantidad_total: data.reduce((s, d) => s + (Number(d.cantidad) || 0), 0),
          monto_total:   data.reduce((s, d) => s + (Number(d.monto)    || 0), 0),
          monto_pendiente: 0,
          monto_devuelto:  0,
        });
      } else {
        setRows(data.rows || []);
        setSerie(data.serie || []);
        setResumen(data.resumen || { operaciones:0, cantidad_total:0, monto_total:0, monto_pendiente:0, monto_devuelto:0 });
      }
    } catch (e) {
      console.error(e);
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el reporte' });
      setRows([]); setSerie([]); setResumen({ operaciones:0, cantidad_total:0, monto_total:0, monto_pendiente:0, monto_devuelto:0 });
    }
    setLoading(false);
  };

  const limpiar = () => {
    setPeriodo('mes');
    setEstado('todos');
    setGroupBy('day');
    setFechaDesde(null);
    setFechaHasta(null);
    setBuscaCliente('');
    setClienteSel(null);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text('Reporte de Ingresos', 14, 14);

    autoTable(doc, {
      head: [['Fecha','Cliente','Traje','Tipo','Estado','Cantidad','Monto (Bs.)']],
      body: rows.map(d => [
        fmtFecha(d.fecha), d.cliente, d.traje, d.tipo, d.estado, d.cantidad,
        Number(d.monto || 0).toFixed(2),
      ]),
      startY: 20,
    });

    // colocar KPIs debajo, compatible con v3/v4
    const prev = (doc.lastAutoTable) || (doc.autoTable && doc.autoTable.previous);
    const lastY = prev ? prev.finalY : 28;

    autoTable(doc, {
      head: [['Ingresos totales (Bs.)','Operaciones','Unidades','Devuelto (Bs.)','Pendiente (Bs.)']],
      body: [[
        Number(resumen.monto_total   || 0).toFixed(2),
        resumen.operaciones || 0,
        resumen.cantidad_total || 0,
        Number(resumen.monto_devuelto || 0).toFixed(2),
        Number(resumen.monto_pendiente|| 0).toFixed(2),
      ]],
      startY: lastY + 8,
    });

    doc.save('reporte_ingresos.pdf');
  };

  const exportCSV = () => {
    const header = ['Fecha','Cliente','Traje','Tipo','Estado','Cantidad','Monto'];
    const csv = [
      header.join(','),
      ...rows.map(d => [
        fmtFecha(d.fecha), d.cliente, d.traje, d.tipo, d.estado, d.cantidad,
        Number(d.monto || 0).toFixed(2),
      ].join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'reporte_ingresos.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  // clientes filtrados por texto
  const clientesFiltrados = clientes.filter(c =>
    (`${c.nombre} ${c.apellido || ''} ${c.ci || ''}`.toLowerCase())
      .includes((buscaCliente || '').toLowerCase())
  );

  return (
    <div style={{ padding: '1rem 0', maxWidth: 1280, margin: '0 auto' }}>
      <Toast ref={toast} />

      <h3 style={{ color: '#b22312', textAlign: 'center', marginBottom: 12, fontWeight: 900, letterSpacing: .6 }}>
        Reporte de ingresos
      </h3>

      {/* Filtros */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 10 }}>
        <Dropdown value={periodo} options={periodos} onChange={e => setPeriodo(e.value)} placeholder="Período" />
        {periodo === 'personalizado' && (
          <>
            <span>Desde</span>
            <Calendar value={fechaDesde} onChange={e => setFechaDesde(e.value)} dateFormat="yy-mm-dd" placeholder="yyyy-mm-dd" />
            <span>Hasta</span>
            <Calendar value={fechaHasta} onChange={e => setFechaHasta(e.value)} dateFormat="yy-mm-dd" placeholder="yyyy-mm-dd" />
            <Button label="Buscar" onClick={fetchData} />
          </>
        )}

        <Dropdown value={estado} options={estados} onChange={e => setEstado(e.value)} placeholder="Estado" />
        <Dropdown value={groupBy} options={agrupaciones} onChange={e => setGroupBy(e.value)} placeholder="Agrupar" />

        {/* Cliente */}
        <span style={{ marginLeft: 'auto' }} />
        <span>Cliente</span>
        <span className="p-input-icon-left">
          <i className="pi pi-search" />
          <InputText value={buscaCliente} onChange={(e) => setBuscaCliente(e.target.value)} placeholder="Buscar (nombre/CI)" />
        </span>
        <Dropdown
          value={clienteSel}
          options={clientesFiltrados.map(c => ({ label: `${c.nombre} ${c.apellido || ''} (${c.ci || '-'})`, value: c }))}
          onChange={e => setClienteSel(e.value)}
          placeholder="Seleccionar"
          style={{ width: 280 }}
          showClear
          filter
        />

        <Button label="Limpiar" className="p-button-secondary" onClick={limpiar} />
        <Button label="CSV" icon="pi pi-download" className="p-button-secondary" onClick={exportCSV} />
        <Button label="PDF" icon="pi pi-file-pdf" className="p-button-danger" onClick={exportPDF} />
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 12 }}>
        {[
          { t: 'Ingresos totales', v: `Bs. ${Number(resumen.monto_total||0).toFixed(2)}` },
          { t: 'Operaciones',      v: resumen.operaciones },
          { t: 'Unidades',         v: resumen.cantidad_total },
          { t: 'Devuelto',         v: `Bs. ${Number(resumen.monto_devuelto||0).toFixed(2)}` },
          { t: 'Pendiente',        v: `Bs. ${Number(resumen.monto_pendiente||0).toFixed(2)}` },
        ].map((k, i) => (
          <div key={i} style={{ background:'#fffdfa', border:'1px solid #0001', borderRadius: 12, padding: 12, boxShadow:'0 2px 8px #0001' }}>
            <div style={{ fontSize: 13, color: '#6b4a27' }}>{k.t}</div>
            <div style={{ fontWeight: 800, fontSize: 22, color: '#b22312' }}>{k.v}</div>
          </div>
        ))}
      </div>

      {/* Serie temporal */}
      <div style={{ background:'#fffdfa', borderRadius: 14, boxShadow:'0 4px 24px #b2231221', padding: 12, marginBottom: 14 }}>
        {serie.length === 0 ? (
          <div style={{ textAlign:'center', padding: 40, color:'#777' }}>No hay datos para graficar</div>
        ) : (
          <div style={{ width:'100%', height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={serie}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="periodo" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="monto" stroke="#b22312" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Tabla detalle */}
      <DataTable
        value={rows}
        paginator rows={10}
        loading={loading}
        stripedRows
        responsiveLayout="scroll"
        emptyMessage="Sin resultados"
      >
        <Column field="fecha" header="Fecha" body={(d) => fmtFecha(d.fecha)} />
        <Column field="cliente" header="Cliente" />
        <Column field="traje" header="Traje" />
        <Column field="tipo" header="Tipo" />
        <Column field="estado" header="Estado" />
        <Column field="cantidad" header="Cant." />
        <Column field="monto" header="Monto (Bs.)" body={(d) => Number(d.monto || 0).toFixed(2)} />
      </DataTable>
    </div>
  );
}
