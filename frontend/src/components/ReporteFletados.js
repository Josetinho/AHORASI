import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { Checkbox } from "primereact/checkbox";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { InputText } from "primereact/inputtext";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

const API_BASE = "http://localhost:5000/api";

const estados = [
  { label: "Todos", value: "" },
  { label: "Pendiente", value: "pendiente" },
  { label: "Devuelto", value: "devuelto" },
];

const periodos = [
  { label: "Hoy", value: "hoy" },
  { label: "Este mes", value: "mes" },
  { label: "Este año", value: "año" },
  { label: "Personalizado", value: "personalizado" },
];

function rango(periodo, fechas = {}) {
  const hoy = new Date();
  const pad = n => String(n).padStart(2,"0");
  if (periodo === "hoy") {
    const d = `${hoy.getFullYear()}-${pad(hoy.getMonth()+1)}-${pad(hoy.getDate())}`;
    return { desde: d, hasta: d };
  }
  if (periodo === "mes") {
    const d1 = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const d2 = new Date(hoy.getFullYear(), hoy.getMonth()+1, 0);
    return { desde: `${d1.getFullYear()}-${pad(d1.getMonth()+1)}-01`, hasta: `${d2.getFullYear()}-${pad(d2.getMonth()+1)}-${pad(d2.getDate())}` };
  }
  if (periodo === "año") {
    return { desde: `${hoy.getFullYear()}-01-01`, hasta: `${hoy.getFullYear()}-12-31` };
  }
  if (periodo === "personalizado" && fechas.desde && fechas.hasta) {
    return {
      desde: fechas.desde.toISOString().split("T")[0],
      hasta: fechas.hasta.toISOString().split("T")[0],
    };
  }
  return {};
}

function fmtFecha(d) {
  if (!d) return "-";
  const date = new Date(d);
  if (isNaN(date)) return d;
  const p = n => String(n).padStart(2,"0");
  return `${p(date.getDate())}/${p(date.getMonth()+1)}/${date.getFullYear()} ${p(date.getHours())}:${p(date.getMinutes())}`;
}

export default function ReporteFletados() {
  const toast = useRef(null);

  // filtros
  const [periodo, setPeriodo] = useState("mes");
  const [fechaDesde, setFechaDesde] = useState(null);
  const [fechaHasta, setFechaHasta] = useState(null);
  const [estado, setEstado] = useState("");
  const [soloConAtraso, setSoloConAtraso] = useState(false);

  const [clientes, setClientes] = useState([]);
  const [cliente, setCliente] = useState(null);
  const [buscaCliente, setBuscaCliente] = useState("");

  const [trajes, setTrajes] = useState([]);
  const [traje, setTraje] = useState(null);
  const [buscaTraje, setBuscaTraje] = useState("");

  // data
  const [rows, setRows] = useState([]);
  const [resumen, setResumen] = useState({ operaciones:0, unidades:0, pendientes:0, devueltos:0, con_multa:0, multa_total:0, monto_total:0 });
  const [serie, setSerie] = useState([]);
  const [loading, setLoading] = useState(false);

  // cargar catálogos (clientes y trajes)
  useEffect(() => {
    const token = localStorage.getItem("token");
    const users = axios.create({ baseURL: `${API_BASE}/users` });
    const stock = axios.create({ baseURL: `${API_BASE}/stock` });
    if (token) {
      users.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      stock.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    }
    (async () => {
      try {
        const [c, t] = await Promise.all([
          users.get("/clientes"),
          stock.get("/")
        ]);
        setClientes(c.data || []);
        setTrajes(t.data || []);
      } catch {
        // catálogos son auxiliares, no bloquear
      }
    })();
  }, []);

  // auto-fetch (excepto en personalizado donde hay botón)
  useEffect(() => {
    if (periodo !== "personalizado") fetchData();
    // eslint-disable-next-line
  }, [periodo, estado, cliente, traje, soloConAtraso]);

  async function fetchData() {
    setLoading(true);
    try {
      const params = {};
      const r = rango(periodo, { desde: fechaDesde, hasta: fechaHasta });
      if (r.desde) params.desde = r.desde;
      if (r.hasta) params.hasta = r.hasta;
      if (estado) params.estado = estado;
      if (cliente?.usuario_id) params.usuario_id = cliente.usuario_id;
      if (traje?.traje_id)     params.traje_id   = traje.traje_id;
      if (soloConAtraso)       params.con_multa  = true;

      const { data } = await axios.get(`${API_BASE}/reports/fletados`, { params });
      setRows(data.rows || []);
      setResumen(data.resumen || { operaciones:0, unidades:0, pendientes:0, devueltos:0, con_multa:0, multa_total:0, monto_total:0 });
      setSerie(data.serie || []);
    } catch (e) {
      console.error(e);
      toast.current?.show({ severity: "error", summary: "Error", detail: "No se pudo cargar el reporte" });
      setRows([]); setResumen({ operaciones:0, unidades:0, pendientes:0, devueltos:0, con_multa:0, multa_total:0, monto_total:0 }); setSerie([]);
    }
    setLoading(false);
  }

  const limpiar = () => {
    setPeriodo("mes");
    setFechaDesde(null); setFechaHasta(null);
    setEstado(""); setCliente(null); setBuscaCliente("");
    setTraje(null); setBuscaTraje("");
    setSoloConAtraso(false);
  };

  // helpers búsqueda local en catálogos
  const clientesFiltrados = clientes
    .filter(c => (c.nombre + " " + (c.apellido || "") + " " + (c.ci || "")).toLowerCase().includes((buscaCliente||"").toLowerCase()));

  const trajesFiltrados = trajes
    .filter(t => (t.nombre + " " + (t.talla || "") + " " + (t.color || "")).toLowerCase().includes((buscaTraje||"").toLowerCase()));

  // export
  const exportCSV = () => {
    const header = ['Fletado ID','Fecha fletado','Fecha devolución','Cliente','CI','Estado','Traje','Talla','Color','Cantidad','Precio','Monto','Días atraso','Multa'];
    const csv = [ header.join(','),
      ...rows.map(r => [
        r.fletado_id,
        fmtFecha(r.fecha_fletado),
        r.fecha_devolucion ? fmtFecha(r.fecha_devolucion) : '-',
        r.cliente,
        r.ci || '',
        r.estado,
        r.traje, r.talla || '', r.color || '',
        r.cantidad,
        Number(r.precio_unitario||0).toFixed(2),
        Number(r.monto||0).toFixed(2),
        r.dias_atraso || 0,
        Number(r.multa||0).toFixed(2)
      ].join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'reporte_fletados.csv'; a.click();
    URL.revokeObjectURL(url);
  };

const exportPDF = () => {
  const doc = new jsPDF();
  doc.text('Reporte de Fletados', 14, 14);

  autoTable(doc, {
    head: [['Fletado','Fletado','Devolución','Cliente','Estado','Traje','Talla','Color','Cant.','Precio','Monto','Atraso','Multa']],
    body: rows.map(r => [
      r.fletado_id,
      fmtFecha(r.fecha_fletado),
      r.fecha_devolucion ? fmtFecha(r.fecha_devolucion) : '-',
      `${r.cliente}${r.ci ? ' (' + r.ci + ')' : ''}`,
      r.estado,
      r.traje,
      r.talla || '',
      r.color || '',
      r.cantidad,
      Number(r.precio_unitario || 0).toFixed(2),
      Number(r.monto || 0).toFixed(2),
      r.dias_atraso || 0,
      Number(r.multa || 0).toFixed(2)
    ]),
    startY: 20
  });

  // versión robusta para obtener la Y final de la tabla anterior en jsPDF-Autotable v3/v4
  const previousTable = (doc.lastAutoTable) || (doc.autoTable && doc.autoTable.previous);
  const lastY = previousTable ? previousTable.finalY : 20;

  // KPIs al final
  autoTable(doc, {
    head: [['Operaciones','Unidades','Pendientes','Devueltos','Con multa','Multa total (Bs.)','Monto total (Bs.)']],
    body: [[
      resumen.operaciones,
      resumen.unidades,
      resumen.pendientes,
      resumen.devueltos,
      resumen.con_multa,
      Number(resumen.multa_total || 0).toFixed(2),
      Number(resumen.monto_total || 0).toFixed(2)
    ]],
    startY: lastY + 8
  });

  doc.save('reporte_fletados.pdf');
};


  return (
    <div style={{ padding: "1rem 0", maxWidth: 1280, margin: "0 auto" }}>
      <Toast ref={toast} />

      <h3 style={{ color: "#b22312", textAlign: "center", marginBottom: 12, fontWeight: 900, letterSpacing: .6 }}>
        Reporte de fletados
      </h3>

      {/* Filtros */}
      <div style={{ background:"#fffdfa", borderRadius: 16, boxShadow: "0 2px 10px #b2231212", padding: 12, marginBottom: 12 }}>
        <div style={{ display:"flex", flexWrap:"wrap", gap:12, alignItems:"center" }}>
          <Dropdown value={periodo} options={periodos} onChange={e=>setPeriodo(e.value)} placeholder="Período" />
          {periodo === "personalizado" && (
            <>
              <span>Desde</span>
              <Calendar value={fechaDesde} onChange={e=>setFechaDesde(e.value)} dateFormat="yy-mm-dd" placeholder="yyyy-mm-dd" />
              <span>Hasta</span>
              <Calendar value={fechaHasta} onChange={e=>setFechaHasta(e.value)} dateFormat="yy-mm-dd" placeholder="yyyy-mm-dd" />
              <Button label="Buscar" onClick={fetchData} />
            </>
          )}

          <Dropdown value={estado} options={estados} onChange={e=>setEstado(e.value)} placeholder="Estado" />

          {/* Cliente */}
          <span style={{ width: 280 }} />
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span>Cliente</span>
            <InputText value={buscaCliente} onChange={e=>setBuscaCliente(e.target.value)} placeholder="Buscar (nombre/CI)" style={{ width:220 }} />
            <Dropdown
              value={cliente}
              options={clientesFiltrados.map(c => ({ label: `${c.nombre} ${c.apellido || ''} (${c.ci || '-'})`, value: c }))}
              onChange={e=>setCliente(e.value)}
              placeholder="Seleccionar"
              style={{ width: 260 }}
              showClear
              filter
            />
          </div>

          {/* Traje */}
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span>Traje</span>
            <InputText value={buscaTraje} onChange={e=>setBuscaTraje(e.target.value)} placeholder="Buscar (nombre/talla/color)" style={{ width:220 }} />
            <Dropdown
              value={traje}
              options={trajesFiltrados.map(t => ({ label: `${t.nombre} ${t.talla || ''} ${t.color || ''}`.trim(), value: t }))}
              onChange={e=>setTraje(e.value)}
              placeholder="Seleccionar"
              style={{ width: 260 }}
              showClear
              filter
            />
          </div>

          {/* Solo con atraso */}
          <div style={{ display:"flex", alignItems:"center", gap:6 }}>
            <Checkbox inputId="soloAtraso" checked={soloConAtraso} onChange={(e)=>setSoloConAtraso(e.checked)} />
            <label htmlFor="soloAtraso">Solo con atraso</label>
          </div>

          <span style={{ marginLeft: "auto" }} />
          <Button label="Limpiar" className="p-button-secondary" onClick={limpiar} />
          <Button label="CSV" icon="pi pi-download" className="p-button-secondary" onClick={exportCSV} />
          <Button label="PDF" icon="pi pi-file-pdf" className="p-button-danger" onClick={exportPDF} />
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 12 }}>
        {[
          { t: 'Operaciones', v: resumen.operaciones },
          { t: 'Unidades', v: resumen.unidades },
          { t: 'Pendientes', v: resumen.pendientes },
          { t: 'Devueltos', v: resumen.devueltos },
          { t: 'Con multa', v: resumen.con_multa },
          { t: 'Multa total', v: `Bs. ${Number(resumen.multa_total||0).toFixed(2)}` },
          { t: 'Monto total', v: `Bs. ${Number(resumen.monto_total||0).toFixed(2)}` },
        ].map((k, i) => (
          <div key={i} style={{ background:'#fffdfa', border:'1px solid #0001', borderRadius: 12, padding: 12, boxShadow:'0 2px 8px #0001' }}>
            <div style={{ fontSize: 13, color: '#6b4a27' }}>{k.t}</div>
            <div style={{ fontWeight: 800, fontSize: 22, color: '#b22312' }}>{k.v}</div>
          </div>
        ))}
      </div>

      {/* Serie (opcional) */}
      <div style={{ background:'#fffdfa', borderRadius: 14, boxShadow:'0 4px 24px #b2231221', padding: 12, marginBottom: 14 }}>
        {serie.length === 0 ? (
          <div style={{ textAlign:'center', padding: 40, color:'#777' }}>No hay datos para graficar</div>
        ) : (
          <div style={{ width:'100%', height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={serie}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="periodo" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="pendientes" stackId="1" fill="#ffd35c" stroke="#ffd35c" />
                <Area type="monotone" dataKey="devueltos"  stackId="1" fill="#b22312" stroke="#b22312" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Tabla */}
      <DataTable
        value={rows}
        paginator rows={10}
        loading={loading}
        emptyMessage="Sin fletados para los filtros seleccionados"
        responsiveLayout="scroll"
        stripedRows
        dataKey="fletado_id"
      >
        <Column field="fletado_id" header="Fletado" sortable />
        <Column field="fecha_fletado" header="Fletado" body={r=>fmtFecha(r.fecha_fletado)} sortable />
        <Column field="fecha_devolucion" header="Devolución" body={r=>r.fecha_devolucion ? fmtFecha(r.fecha_devolucion) : '-'} sortable />
        <Column field="cliente" header="Cliente" sortable />
        <Column field="ci" header="CI" />
        <Column field="estado" header="Estado" body={r=>(
          <span style={{ fontWeight: 800, color: r.estado==='pendiente' ? '#ff9800' : '#2e7d32' }}>
            {r.estado.charAt(0).toUpperCase() + r.estado.slice(1)}
          </span>
        )} sortable />
        <Column field="traje" header="Traje" sortable />
        <Column field="talla" header="Talla" />
        <Column field="color" header="Color" />
        <Column field="cantidad" header="Cant." sortable />
        <Column field="precio_unitario" header="Precio" body={r=>Number(r.precio_unitario||0).toFixed(2)} />
        <Column field="monto" header="Monto" body={r=>Number(r.monto||0).toFixed(2)} sortable />
        <Column field="dias_atraso" header="Atraso (d)" />
        <Column field="multa" header="Multa (Bs.)" body={r=>Number(r.multa||0).toFixed(2)} />
      </DataTable>
    </div>
  );
}
