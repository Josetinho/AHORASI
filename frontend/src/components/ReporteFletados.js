import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";

const API_BASE = "http://localhost:5000/api";

const estados = [
  { label: "Todos", value: "" },
  { label: "Pendiente", value: "pendiente" },
  { label: "Devuelto", value: "devuelto" },
];

const todayStr = () => new Date().toISOString().split("T")[0];

export default function ReporteFletados() {
  const toast = useRef(null);
  const [rows, setRows] = useState([]);
  const [desde, setDesde] = useState(todayStr());
  const [hasta, setHasta] = useState(todayStr());
  const [estado, setEstado] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchData(); /* eslint-disable-next-line */ }, [desde, hasta, estado]);

  async function fetchData() {
    setLoading(true);
    try {
      const params = { desde, hasta };
      if (estado) params.estado = estado;
      const { data } = await axios.get(`${API_BASE}/reports/fletados`, { params });
      setRows(data.rows || []);
    } catch (e) {
      console.error(e);
      toast.current?.show({ severity: "error", summary: "Error", detail: "No se pudo cargar" });
    }
    setLoading(false);
  }

  return (
    <div style={{ padding: "1rem 0" }}>
      <Toast ref={toast} />
      {/* Filtros mínimos */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 12 }}>
        <span>Desde</span>
        <Calendar value={desde ? new Date(desde) : null} onChange={e => setDesde(e.value ? e.value.toISOString().split("T")[0] : "")} dateFormat="yy-mm-dd" />
        <span>Hasta</span>
        <Calendar value={hasta ? new Date(hasta) : null} onChange={e => setHasta(e.value ? e.value.toISOString().split("T")[0] : "")} dateFormat="yy-mm-dd" />
        <Dropdown value={estado} options={estados} onChange={(e) => setEstado(e.value)} placeholder="Estado" />
        <Button label="Actualizar" icon="pi pi-refresh" onClick={fetchData} />
      </div>

      {/* Tabla minimal: Traje + Estado */}
      <DataTable
        value={rows}
        paginator rows={10}
        loading={loading}
        emptyMessage="Sin fletados en el periodo seleccionado"
        responsiveLayout="scroll"
        stripedRows
      >
        <Column field="traje" header="Traje" />
        <Column field="estado" header="Estado" />
      </DataTable>
    </div>
  );
}
