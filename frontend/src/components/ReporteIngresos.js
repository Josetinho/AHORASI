import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Calendar } from 'primereact/calendar';
import { Dropdown } from 'primereact/dropdown';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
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
  if (periodo === 'hoy') {
    const d = hoy.toISOString().split('T')[0];
    return { desde: d, hasta: d };
  } else if (periodo === 'mes') {
    const desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const hasta = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    return {
      desde: `${desde.getFullYear()}-${String(desde.getMonth()+1).padStart(2,'0')}-01`,
      hasta: `${hasta.getFullYear()}-${String(hasta.getMonth()+1).padStart(2,'0')}-${String(hasta.getDate()).padStart(2,'0')}`
    };
  } else if (periodo === 'año') {
    return { desde: `${hoy.getFullYear()}-01-01`, hasta: `${hoy.getFullYear()}-12-31` };
  } else if (periodo === 'personalizado' && fechas.desde && fechas.hasta) {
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
  const p = n => String(n).padStart(2,'0');
  return `${p(date.getDate())}/${p(date.getMonth()+1)}/${date.getFullYear()} ${p(date.getHours())}:${p(date.getMinutes())}`;
}

export default function ReporteIngresos() {
  const toast = useRef(null);
  const [periodo, setPeriodo] = useState('mes');
  const [estado, setEstado] = useState('todos');
  const [groupBy, setGroupBy] = useState('day');
  const [fechaDesde, setFechaDesde] = useState(null);
  const [fechaHasta, setFechaHasta] = useState(null);
  const [rows, setRows] = useState([]);
  const [serie, setSerie] = useState([]);
  const [resumen, setResumen] = useState({ operaciones:0, cantidad_total:0, monto_total:0, monto_pendiente:0, monto_devuelto:0 });
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchData(); /* eslint-disable-next-line */ }, [periodo, estado, groupBy, fechaDesde, fechaHasta]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = {};
      const r = rango(periodo, { desde: fechaDesde, hasta: fechaHasta });
      if (r.desde) params.desde = r.desde;
      if (r.hasta) params.hasta = r.hasta;
      if (estado) params.estado = estado;
      if (groupBy) params.group_by = groupBy;

      const { data } = await axios.get(`${API_BASE}/reports/ingresos`, { params });

      // Soportar backend viejo (array plano) o nuevo ({rows, serie, resumen})
      if (Array.isArray(data)) {
        setRows(data);
        setSerie([]);
        setResumen({ operaciones: data.length, cantidad_total: data.reduce((s,d)=>s+(Number(d.cantidad)||0),0), monto_total: data.reduce((s,d)=>s+(Number(d.monto)||0),0), monto_pendiente: 0, monto_devuelto: 0 });
      } else {
        setRows(data.rows || []);
        setSerie(data.serie || []);
        setResumen(data.resumen || { operaciones:0, cantidad_total:0, monto_total:0, monto_pendiente:0, monto_devuelto:0 });
      }
    } catch (e) {
      toast.current?.show({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el reporte' });
      setRows([]); setSerie([]); setResumen({ operaciones:0, cantidad_total:0, monto_total:0, monto_pendiente:0, monto_devuelto:0 });
    }
    setLoading(false);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text('Reporte de Ingresos', 14, 14);
    autoTable(doc, {
      head: [['Fecha','Cliente','Traje','Tipo','Estado','Cantidad','Monto (Bs.)']],
      body: rows.map(d => [fmtFecha(d.fecha), d.cliente, d.traje, d.tipo, d.estado, d.cantidad, Number(d.monto || 0).toFixed(2)]),
      startY: 20
    });
    doc.save('reporte_ingresos.pdf');
  };

  const exportCSV = () => {
    const csv = [
      ['Fecha','Cliente','Traje','Tipo','Estado','Cantidad','Monto'].join(','),
      ...rows.map(d => [fmtFecha(d.fecha), d.cliente, d.traje, d.tipo, d.estado, d.cantidad, Number(d.monto || 0).toFixed(2)].join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'reporte_ingresos.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ padding: '1rem 0' }}>
      <Toast ref={toast} />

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
        <span style={{ marginLeft: 'auto' }} />
        <Button label="CSV" icon="pi pi-download" className="p-button-secondary" onClick={exportCSV} />
        <Button label="PDF" icon="pi pi-file-pdf" className="p-button-danger" onClick={exportPDF} />
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 12 }}>
        {[
          { t: 'Ingresos totales', v: `Bs. ${Number(resumen.monto_total||0).toFixed(2)}` },
          { t: 'Operaciones', v: resumen.operaciones },
          { t: 'Devuelto', v: `Bs. ${Number(resumen.monto_devuelto||0).toFixed(2)}` },
          { t: 'Pendiente', v: `Bs. ${Number(resumen.monto_pendiente||0).toFixed(2)}` },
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
      <DataTable value={rows} paginator rows={10} loading={loading} stripedRows responsiveLayout="scroll" emptyMessage="Sin resultados">
        <Column field="fecha" header="Fecha" body={d => fmtFecha(d.fecha)} />
        <Column field="cliente" header="Cliente" />
        <Column field="traje" header="Traje" />
        <Column field="tipo" header="Tipo" />
        <Column field="estado" header="Estado" />
        <Column field="cantidad" header="Cant." />
        <Column field="monto" header="Monto (Bs.)" body={d => Number(d.monto || 0).toFixed(2)} />
      </DataTable>
    </div>
  );
}
