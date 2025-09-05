import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LabelList } from 'recharts';
import { Dropdown } from 'primereact/dropdown';
import { Calendar } from 'primereact/calendar';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';
import { Toast } from 'primereact/toast';

const API_BASE = 'http://localhost:5000/api';

const filtrosPeriodo = [
  { label: 'Hoy', value: 'hoy' },
  { label: 'Este mes', value: 'mes' },
  { label: 'Este año', value: 'año' },
  { label: 'Personalizado', value: 'personalizado' }
];

function obtenerRangoPeriodo(periodo, fechas = {}) {
  const hoy = new Date();
  if (periodo === 'hoy') {
    const d = hoy;
    return { desde: d.toISOString().split('T')[0], hasta: d.toISOString().split('T')[0] };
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
    return { desde: fechas.desde.toISOString().split('T')[0], hasta: fechas.hasta.toISOString().split('T')[0] };
  }
  return {};
}

export default function RankingTrajes() {
  const toast = useRef(null);
  const [periodo, setPeriodo] = useState('mes');
  const [fechaDesde, setFechaDesde] = useState(null);
  const [fechaHasta, setFechaHasta] = useState(null);
  const [topN, setTopN] = useState(20);
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchRanking(); /* eslint-disable-next-line */ }, [periodo, fechaDesde, fechaHasta, topN]);

  const fetchRanking = async () => {
    setLoading(true);
    try {
      const params = {};
      const r = obtenerRangoPeriodo(periodo, { desde: fechaDesde, hasta: fechaHasta });
      if (r.desde) params.desde = r.desde;
      if (r.hasta) params.hasta = r.hasta;
      params.limit = topN;

      const { data } = await axios.get(`${API_BASE}/reports/ranking-trajes`, { params });
      setRanking(Array.isArray(data) ? data : []);
    } catch {
      setRanking([]);
      toast.current?.show({ severity: 'warn', summary: 'Sin datos', detail: 'No hay datos para el período' });
    }
    setLoading(false);
  };

  const exportCSV = () => {
    const csv = [
      ['Traje','Cantidad'].join(','),
      ...ranking.map(r => [r.nombre, r.cantidad].join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'ranking_trajes.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ padding: "1rem 0", maxWidth: 1200, margin: "0 auto" }}>
      <Toast ref={toast} />

      <h3 style={{ color: "#b22312", textAlign: "center", marginBottom: "1rem", fontWeight: 800, letterSpacing: .6 }}>
        Ranking de trajes más alquilados
      </h3>

      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
        <Dropdown value={periodo} options={filtrosPeriodo} onChange={e => setPeriodo(e.value)} placeholder="Periodo" />
        {periodo === "personalizado" && (
          <>
            <span>Desde</span>
            <Calendar value={fechaDesde} onChange={e => setFechaDesde(e.value)} placeholder="Desde" />
            <span>Hasta</span>
            <Calendar value={fechaHasta} onChange={e => setFechaHasta(e.value)} placeholder="Hasta" />
            <Button label="Buscar" onClick={fetchRanking} />
          </>
        )}
        <span style={{ marginLeft: 'auto' }} />
        <span>Top</span>
        <InputNumber value={topN} onValueChange={e => setTopN(e.value)} min={3} max={50} showButtons />
        <Button label="CSV" icon="pi pi-download" className="p-button-secondary" onClick={exportCSV} />
      </div>

      <div style={{ width: "100%", height: 440, background: "#fffdfa", borderRadius: 18, boxShadow: "0 4px 24px #b2231221", padding: 12, marginBottom: 20 }}>
        {ranking.length === 0 ? (
          <div style={{ textAlign: "center", marginTop: 100, color: "#888" }}>
            No hay datos para el período seleccionado.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={ranking} layout="vertical" margin={{ top: 18, right: 25, left: 5, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="nombre" width={180} />
              <Tooltip />
              <Bar dataKey="cantidad" fill="#b22312">
                <LabelList dataKey="cantidad" position="right" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Tabla resumen */}
      {ranking.length > 0 && (
        <div style={{ background: "#fffdfa", borderRadius: 14, boxShadow: "0 2px 8px #b2231221", padding: 16 }}>
          <h4>Detalle:</h4>
          <table style={{ width: "100%", fontSize: 16 }}>
            <thead>
              <tr style={{ background: "#f4f4f4" }}>
                <th style={{ padding: 6 }}>#</th>
                <th style={{ padding: 6 }}>Traje</th>
                <th style={{ padding: 6 }}>Cantidad</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((r, i) => (
                <tr key={r.nombre + i}>
                  <td style={{ padding: 6 }}>{i + 1}</td>
                  <td style={{ padding: 6 }}>{r.nombre}</td>
                  <td style={{ padding: 6, fontWeight: 700 }}>{r.cantidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
