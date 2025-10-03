// src/components/RankingTrajes.js
import React, { useEffect, useRef, useState, useMemo } from 'react';
import axios from 'axios';
import { Dropdown } from 'primereact/dropdown';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { Toast } from 'primereact/toast';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LabelList } from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API_BASE = 'http://localhost:5000/api';

const periodos = [
  { label: 'Hoy', value: 'hoy' },
  { label: 'Este mes', value: 'mes' },
  { label: 'Este año', value: 'año' },
  { label: 'Personalizado', value: 'personalizado' },
];

function rango(periodo, fechas = {}) {
  const hoy = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  if (periodo === 'hoy') {
    const d = `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`;
    return { desde: d, hasta: d };
  }
  if (periodo === 'mes') {
    const d1 = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const d2 = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    return { desde: `${d1.getFullYear()}-${pad(d1.getMonth() + 1)}-01`, hasta: `${d2.getFullYear()}-${pad(d2.getMonth() + 1)}-${pad(d2.getDate())}` };
  }
  if (periodo === 'año') {
    return { desde: `${hoy.getFullYear()}-01-01`, hasta: `${hoy.getFullYear()}-12-31` };
  }
  if (periodo === 'personalizado' && fechas.desde && fechas.hasta) {
    return { desde: fechas.desde.toISOString().split('T')[0], hasta: fechas.hasta.toISOString().split('T')[0] };
  }
  return {};
}

export default function RankingTrajes() {
  const toast = useRef(null);

  // filtros
  const [periodo, setPeriodo] = useState('mes');
  const [fechaDesde, setFechaDesde] = useState(null);
  const [fechaHasta, setFechaHasta] = useState(null);
  const [topN, setTopN] = useState(20);
  const [busqueda, setBusqueda] = useState('');

  // data
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(false);

  // auto-fetch cuando NO es personalizado
  useEffect(() => {
    if (periodo !== 'personalizado') fetchRanking();
    // eslint-disable-next-line
  }, [periodo, topN]);

  const fetchRanking = async () => {
    setLoading(true);
    try {
      const params = { limit: topN };
      const r = rango(periodo, { desde: fechaDesde, hasta: fechaHasta });
      if (r.desde) params.desde = r.desde;
      if (r.hasta) params.hasta = r.hasta;

      const { data } = await axios.get(`${API_BASE}/reports/ranking-trajes`, { params });
      setRanking(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
      setRanking([]);
      toast.current?.show({ severity: 'warn', summary: 'Sin datos', detail: 'No hay datos para el período' });
    }
    setLoading(false);
  };

  // aplicar búsqueda y calcular % participación
  const rankingFiltrado = useMemo(() => {
    const q = (busqueda || '').toLowerCase().trim();
    const base = q ? ranking.filter(r => (r.nombre || '').toLowerCase().includes(q)) : ranking;
    const total = base.reduce((s, r) => s + (Number(r.cantidad) || 0), 0) || 1;
    return base.map(r => ({
      ...r,
      porcentaje: Number(((Number(r.cantidad) || 0) * 100) / total).toFixed(1)
    }));
  }, [ranking, busqueda]);

  const exportCSV = () => {
    const header = ['#', 'Traje', 'Cantidad', '%'];
    const rows = rankingFiltrado.map((r, i) => [i + 1, r.nombre, r.cantidad, r.porcentaje]);
    const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'ranking_trajes.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text('Ranking de trajes', 14, 14);
    autoTable(doc, {
      head: [['#', 'Traje', 'Cantidad', '%']],
      body: rankingFiltrado.map((r, i) => [i + 1, r.nombre, r.cantidad, r.porcentaje]),
      startY: 20
    });
    doc.save('ranking_trajes.pdf');
  };

  return (
    <div style={{ padding: '1rem 0', maxWidth: 1200, margin: '0 auto' }}>
      <Toast ref={toast} />

      <h3 style={{ color: '#b22312', textAlign: 'center', marginBottom: '1rem', fontWeight: 800, letterSpacing: .6 }}>
        Ranking de trajes más alquilados
      </h3>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <Dropdown value={periodo} options={periodos} onChange={e => setPeriodo(e.value)} placeholder="Período" />
        {periodo === 'personalizado' && (
          <>
            <span>Desde</span>
            <Calendar value={fechaDesde} onChange={e => setFechaDesde(e.value)} placeholder="Desde" dateFormat="yy-mm-dd" />
            <span>Hasta</span>
            <Calendar value={fechaHasta} onChange={e => setFechaHasta(e.value)} placeholder="Hasta" dateFormat="yy-mm-dd" />
            <Button label="Buscar" onClick={fetchRanking} />
          </>
        )}

        <span style={{ marginLeft: 'auto' }} />
        <span>Top</span>
        <InputNumber value={topN} onValueChange={e => setTopN(e.value)} min={3} max={50} showButtons />
        <span className="p-input-icon-left">
          <i className="pi pi-search" />
          <InputText placeholder="Buscar traje" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
        </span>
        <Button label="CSV" icon="pi pi-download" className="p-button-secondary" onClick={exportCSV} />
        <Button label="PDF" icon="pi pi-file-pdf" className="p-button-danger" onClick={exportPDF} />
      </div>

      {/* Gráfico */}
      <div style={{ width: '100%', height: 440, background: '#fffdfa', borderRadius: 18, boxShadow: '0 4px 24px #b2231221', padding: 12, marginBottom: 20 }}>
        {rankingFiltrado.length === 0 ? (
          <div style={{ textAlign: 'center', marginTop: 100, color: '#888' }}>No hay datos para el período seleccionado.</div>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={rankingFiltrado} layout="vertical" margin={{ top: 18, right: 25, left: 5, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="nombre" width={220} />
              <Tooltip />
              <Bar dataKey="cantidad" fill="#b22312">
                <LabelList dataKey="cantidad" position="right" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Tabla detalle */}
      {rankingFiltrado.length > 0 && (
        <div style={{ background: '#fffdfa', borderRadius: 14, boxShadow: '0 2px 8px #b2231221', padding: 16 }}>
          <h4>Detalle</h4>
          <table style={{ width: '100%', fontSize: 16 }}>
            <thead>
              <tr style={{ background: '#f4f4f4' }}>
                <th style={{ padding: 6 }}>#</th>
                <th style={{ padding: 6, textAlign: 'left' }}>Traje</th>
                <th style={{ padding: 6, textAlign: 'right' }}>Cantidad</th>
                <th style={{ padding: 6, textAlign: 'right' }}>%</th>
              </tr>
            </thead>
            <tbody>
              {rankingFiltrado.map((r, i) => (
                <tr key={r.nombre + i}>
                  <td style={{ padding: 6 }}>{i + 1}</td>
                  <td style={{ padding: 6 }}>{r.nombre}</td>
                  <td style={{ padding: 6, textAlign: 'right', fontWeight: 700 }}>{r.cantidad}</td>
                  <td style={{ padding: 6, textAlign: 'right' }}>{r.porcentaje}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
