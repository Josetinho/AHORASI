// src/components/GestionReservasAdmin.js
import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Toast } from "primereact/toast";

const API_BASE = "http://localhost:5000/api";

const GestionReservasAdmin = () => {
  const [reservas, setReservas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filtroCliente, setFiltroCliente] = useState("");

  const [showGarantia, setShowGarantia] = useState(false);
  const [garantiaEdit, setGarantiaEdit] = useState("");
  const [reservaEdit, setReservaEdit] = useState(null);

  // NUEVO: detalle
  const [showDetalle, setShowDetalle] = useState(false);
  const [detalle, setDetalle] = useState(null);

  const toast = useRef(null);
  const api = axios.create({ baseURL: `${API_BASE}/reservas` });

  useEffect(() => {
    fetchReservas();
    // eslint-disable-next-line
  }, []);

  const fetchReservas = async () => {
    setLoading(true);
    const token = localStorage.getItem("token");
    try {
      const { data } = await api.get("/", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setReservas(
        data.map((r) => ({
          ...r,
          items: Array.isArray(r.items) ? r.items : null,
        }))
      );
    } catch {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudieron obtener reservas",
      });
    } finally {
      setLoading(false);
    }
  };

  const abrirGarantia = (reserva) => {
    setReservaEdit(reserva);
    setGarantiaEdit(reserva.garantia || "");
    setShowGarantia(true);
  };

  const guardarGarantia = async () => {
    const token = localStorage.getItem("token");
    try {
      await api.patch(
        `/${reservaEdit.reserva_id}`,
        { garantia: garantiaEdit },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.current.show({
        severity: "success",
        summary: "Guardado",
        detail: "Garantía actualizada",
      });
      setShowGarantia(false);
      fetchReservas();
    } catch (err) {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: err.response?.data?.error || "No se pudo guardar",
      });
    }
  };

  const fletarReserva = async (reserva) => {
    if (!reserva.garantia && !garantiaEdit) {
      toast.current.show({
        severity: "warn",
        summary: "Falta garantía",
        detail: "Agrega la garantía antes de fletar.",
      });
      return;
    }
    const token = localStorage.getItem("token");
    try {
      await api.patch(`/${reserva.reserva_id}/fletar`, {}, { headers: { Authorization: `Bearer ${token}` } });
      toast.current.show({ severity: "success", summary: "Fletado", detail: "Reserva convertida a fletado" });
      fetchReservas();
    } catch (err) {
      toast.current.show({ severity: "error", summary: "Error", detail: err.response?.data?.error || "No se pudo fletar" });
    }
  };

  const cancelarReserva = async (id) => {
    const token = localStorage.getItem("token");
    try {
      await api.patch(`/${id}/cancelar`, {}, { headers: { Authorization: `Bearer ${token}` } });
      toast.current.show({ severity: "success", summary: "Cancelada", detail: "Reserva cancelada" });
      fetchReservas();
    } catch (err) {
      toast.current.show({ severity: "error", summary: "Error", detail: err.response?.data?.error || "No se pudo cancelar" });
    }
  };

  // NUEVO: cargar detalle desde el backend
  const verDetalle = async (reserva_id) => {
    const token = localStorage.getItem("token");
    try {
      const { data } = await api.get(`/${reserva_id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDetalle(data);
      setShowDetalle(true);
    } catch {
      toast.current.show({
        severity: "error",
        summary: "Error",
        detail: "No se pudo cargar el detalle",
      });
    }
  };

  const filtro = (reservas || []).filter((r) =>
    (r.cliente || "").toString().toLowerCase().includes(filtroCliente.trim().toLowerCase())
  );

  return (
    <div style={{ padding: "2rem" }}>
      <Toast ref={toast} />
      <h2 style={{ textAlign: "center", marginBottom: "1rem" }}>Gestión de Reservas</h2>

      {/* Buscador por cliente */}
      <div style={{ marginBottom: 12, display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ fontWeight: 600 }}>Buscar por cliente:</span>
        <InputText
          value={filtroCliente}
          onChange={(e) => setFiltroCliente(e.target.value)}
          placeholder="Nombre del cliente"
          style={{ width: 300 }}
        />
        <Button label="Refrescar" icon="pi pi-refresh" className="p-button-text" onClick={fetchReservas} />
      </div>

      <DataTable value={filtro} loading={loading} paginator rows={10} dataKey="reserva_id" responsiveLayout="scroll">
        <Column field="reserva_id" header="#" style={{ width: 70 }} />
        <Column
          header="Cliente"
          body={(r) => (
            <div>
              <b>{r.cliente}</b>
              {r.ci && <div>CI: {r.ci}</div>}
              {r.telefono && <div>Tel: {r.telefono}</div>}
            </div>
          )}
        />
        {/* Eliminamos la columna Items */}
        <Column field="fecha_reserva" header="Fecha" />
        {/* Si tu DB usa fecha_evento; si ya renombraste, cambia a fecha_expira */}
        <Column field="fecha_evento" header="Expira" />
        <Column
          header="Estado"
          body={(r) => (
            <span
              style={{
                fontWeight: 700,
                color: r.estado === "pendiente" ? "#d08700" : r.estado === "fletada" ? "#2e7d32" : "#8e8e8e",
              }}
            >
              {r.estado}
            </span>
          )}
          style={{ width: 120 }}
        />
        <Column
          header="Garantía"
          body={(r) => (
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span>{r.garantia ? <b>{r.garantia}</b> : <i style={{ color: "#999" }}>—</i>}</span>
              {r.estado === "pendiente" && (
                <Button icon="pi pi-pencil" className="p-button-text p-button-sm" onClick={() => abrirGarantia(r)} />
              )}
            </div>
          )}
          style={{ width: 160 }}
        />
        <Column
          header="Acciones"
          body={(r) => (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {/* NUEVO: botón Ver (detalles) */}
              <Button icon="pi pi-eye" className="p-button-info p-button-sm" tooltip="Ver detalle" onClick={() => verDetalle(r.reserva_id)} />
              {r.estado === "pendiente" && (
                <>
                  <Button label="Fletar" className="p-button-success p-button-sm" onClick={() => fletarReserva(r)} />
                  <Button label="Cancelar" className="p-button-danger p-button-sm" onClick={() => cancelarReserva(r.reserva_id)} />
                </>
              )}
            </div>
          )}
          style={{ width: 260 }}
        />
      </DataTable>

      {/* Modal editar garantía */}
      <Dialog
        header={`Garantía — Reserva #${reservaEdit?.reserva_id || ""}`}
        visible={showGarantia}
        onHide={() => setShowGarantia(false)}
        style={{ width: 420 }}
        footer={
          <>
            <Button label="Cancelar" className="p-button-text" onClick={() => setShowGarantia(false)} />
            <Button label="Guardar" icon="pi pi-check" onClick={guardarGarantia} />
          </>
        }
      >
        <div style={{ display: "grid", gap: 8 }}>
          <label>Ingresa/edita la garantía (texto corto):</label>
          <InputText value={garantiaEdit} onChange={(e) => setGarantiaEdit(e.target.value)} placeholder="Ej: Carnet original" />
          <small style={{ color: "#777" }}>
            Esta garantía quedará asociada a la reserva y será usada al convertirla en fletado.
          </small>
        </div>
      </Dialog>

      {/* NUEVO: Detalle de reserva */}
      <Dialog header="Detalle de Reserva" visible={showDetalle} style={{ width: 560 }} onHide={() => setShowDetalle(false)}>
        {detalle ? (
          <div style={{ lineHeight: 1.7 }}>
            <p><b>Cliente:</b> {detalle.cliente}</p>
            <div style={{ marginLeft: 8, color: "#666" }}>
              <div>CI: {detalle.cliente_detalle?.ci}</div>
              <div>Tel: {detalle.cliente_detalle?.telefono || "—"}</div>
            </div>

            <p><b>Garantía:</b> {detalle.garantia || "—"}</p>
            <p>
              <b>Fecha reserva:</b> {detalle.fecha_reserva}<br />
              {/* Si renombraste la columna a fecha_expira, cambia aquí también */}
              <b>Expira:</b> {detalle.fecha_evento || detalle.fecha_evento}<br />
              <b>Estado:</b> {detalle.estado}
            </p>

            <b>Ítems:</b>
            <ul>
              {detalle.items?.map((it, i) => (
                <li key={i}>
                  <b>{it.nombre || it.traje}</b> | Talla: {it.talla || "—"} | Color: {it.color || "—"} | Cantidad: {it.cantidad}
                  {Array.isArray(it.prendas) && it.prendas.length > 0 && (
                    <>
                      <br />
                      <small>Prendas: {it.prendas.join(", ")}</small>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          "Cargando..."
        )}
      </Dialog>
    </div>
  );
};

export default GestionReservasAdmin;
