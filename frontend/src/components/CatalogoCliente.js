// src/components/CatalogoCliente.js
import React, { useEffect, useState, useRef, Suspense, useMemo } from "react";
import axios from "axios";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { Toast } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { useAuth } from "../context/authContext";

// 3D
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF, Environment, ContactShadows } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";

const API_BASE = "http://localhost:5000/api";
const HEADER_BG = process.env.PUBLIC_URL + "/images/BOLIVIA_CULTURE.jpg";

// Rutas a tus modelos .glb en public/
const GLB_CUECA_MUJER = process.env.PUBLIC_URL + "/models/cueca_mujer.glb";
const GLB_CUECA_VARON = process.env.PUBLIC_URL + "/models/cueca_varon.glb";

// -------------------- Utils --------------------
function agruparTrajesPorNombre(trajes) {
  const mapa = {};
  for (const traje of trajes) {
    if (!mapa[traje.nombre]) mapa[traje.nombre] = [];
    mapa[traje.nombre].push(traje);
  }
  const ordenTallas = ["S", "M", "L", "XL", "14", "12", "10", "8", "6"];
  return Object.entries(mapa).map(([nombre, variantes]) => {
    const tallas = ordenTallas.filter((t) => variantes.some((v) => v.talla === t));
    const colores = [
      ...new Set(
        variantes
          .filter((v) => Number(v.cantidad_disponible) > 0)
          .map((v) => (v.color || "").trim())
          .filter(Boolean)
      ),
    ];
    const prendasUnicas = [];
    const nombres = new Set();
    variantes.forEach((v) => {
      (v.prendas || []).forEach((p) => {
        const n = (p?.nombre_prenda || "").trim();
        if (n && !nombres.has(n)) {
          nombres.add(n);
          prendasUnicas.push(n);
        }
      });
    });
    const imagenes = variantes.reduce((acc, v) => {
      if (v.imagenes?.length) acc.push(...v.imagenes);
      else if (v.imagen) acc.push(v.imagen);
      return acc;
    }, []);
    const total = variantes.reduce((s, v) => s + Number(v.cantidad_disponible || 0), 0);
    const precio = variantes[0]?.precio ?? "";

    const stockPorTalla = {};
    tallas.forEach((t) => {
      stockPorTalla[t] = variantes
        .filter((v) => v.talla === t)
        .reduce((s, v) => s + Number(v.cantidad_disponible || 0), 0);
    });

    return {
      nombre,
      variantes,
      total,
      tallas,
      colores,
      precio,
      imagenes,
      prendas: prendasUnicas,
      descripcion: variantes[0]?.descripcion || "",
      stockPorTalla,
    };
  });
}

// -------------------- 3D Components --------------------xdxd
function Model({ url, scale = 0.1, rotation = [0, 0, 0], position = [0, -1, 0] }) {
  const { scene } = useGLTF(url);
  const cloned = useMemo(() => scene.clone(), [scene]);
  return <primitive object={cloned} scale={scale} rotation={rotation} position={position} />;
}
function RotatingModel({ url }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.3;
  });
  return <Model ref={ref} url={url} scale={1.7} position={[0, 0, 0]} />;
}
function Viewer3D({ url }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [0, 1.5, 4], fov: 25 }}
      style={{ width: "100%", height: "100%" }}
    >
      <directionalLight position={[5, 5, 5]} intensity={1.2} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[-5, 2, -5]} intensity={0.4} />
      <Suspense fallback={null}>
        <Environment preset="city" background={false} />
        <RotatingModel url={url} />
        <ContactShadows position={[0, -1, 0]} opacity={0.5} scale={10} blur={2} far={4} />
        <EffectComposer>
          <Bloom luminanceThreshold={0.2} luminanceSmoothing={0.9} intensity={0.4} />
        </EffectComposer>
      </Suspense>
      <OrbitControls enablePan={false} minDistance={1.4} maxDistance={8} enableDamping dampingFactor={0.1} />
    </Canvas>
  );
}

// -------------------- Main --------------------
const CatalogoCliente = () => {
  const { user, logoutUser } = useAuth();
  const toast = useRef(null);

  const [grupos, setGrupos] = useState([]);

  const [showReserva, setShowReserva] = useState(false);
  const [reservaGrupo, setReservaGrupo] = useState(null);
  const [tallaSeleccionada, setTallaSeleccionada] = useState("");
  const [colorSeleccionado, setColorSeleccionado] = useState("");
  const [cantidad, setCantidad] = useState(1);

  // Carrito
  const [carrito, setCarrito] = useState([]);
  const [showCarrito, setShowCarrito] = useState(false);

  // Mis reservas
  const [showReservas, setShowReservas] = useState(false);
  const [reservas, setReservas] = useState([]);

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [modalAlerta, setModalAlerta] = useState({ visible: false, mensaje: "" });

  // ---- Nuevo: visor 360° a pantalla completa ----
  const [viewer360, setViewer360] = useState({ open: false, url: null, title: "" });
  const open360 = (title, url) => setViewer360({ open: true, url, title });
  const close360 = () => setViewer360({ open: false, url: null, title: "" });

  useEffect(() => {
    const onEsc = (e) => e.key === "Escape" && close360();
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, []);
  useEffect(() => {
    // Bloquear scroll detrás del overlay
    document.body.style.overflow = viewer360.open ? "hidden" : "";
  }, [viewer360.open]);

  useEffect(() => {
    fetchCatalogo();
    fetchMisReservas();
  }, []);

  const fetchCatalogo = async () => {
    const token = localStorage.getItem("token");
    try {
      const { data } = await axios.get(`${API_BASE}/catalogo`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setGrupos(agruparTrajesPorNombre(data));
    } catch {
      toast.current?.show({ severity: "error", summary: "Error", detail: "No se pudo cargar el catálogo" });
    }
  };

  const fetchMisReservas = async () => {
    const token = localStorage.getItem("token");
    try {
      const { data } = await axios.get(`${API_BASE}/reservas/mias`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setReservas(data);
    } catch {
      toast.current?.show({ severity: "error", summary: "Error", detail: "No se pudieron obtener tus reservas" });
    }
  };

  const abrirReserva = (grupo) => {
    setReservaGrupo(grupo);
    setTallaSeleccionada("");
    setColorSeleccionado("");
    setCantidad(1);
    setShowReserva(true);
  };

  const coloresDisponibles = () => {
    if (!reservaGrupo || !tallaSeleccionada) return [];
    return [
      ...new Set(
        reservaGrupo.variantes
          .filter((v) => v.talla === tallaSeleccionada && Number(v.cantidad_disponible) > 0)
          .map((v) => (v.color || "").trim())
          .filter(Boolean)
      ),
    ];
  };

  const varianteSeleccionada = () => {
    if (!reservaGrupo || !tallaSeleccionada || !colorSeleccionado) return null;
    return reservaGrupo.variantes.find((v) => v.talla === tallaSeleccionada && v.color === colorSeleccionado);
  };

  const stockDisponible = () => {
    const v = varianteSeleccionada();
    return v ? Number(v.cantidad_disponible || 0) : 0;
  };

  // --- Carrito ---
  const agregarAlCarrito = () => {
    const variante = varianteSeleccionada();
    if (!variante) {
      setModalAlerta({ visible: true, mensaje: `Debes seleccionar talla y color válidos.` });
      return;
    }
    if (cantidad < 1 || cantidad > Number(variante.cantidad_disponible)) {
      setModalAlerta({
        visible: true,
        mensaje: `Solo hay ${variante.cantidad_disponible} unidades disponibles para talla ${tallaSeleccionada} y color ${colorSeleccionado}`,
      });
      return;
    }
    const ya = carrito.find((i) => i.traje_id === variante.traje_id);
    if (ya) {
      const nueva = ya.cantidad + cantidad;
      if (nueva > Number(variante.cantidad_disponible)) {
        setModalAlerta({
          visible: true,
          mensaje: `Supera el stock disponible (${variante.cantidad_disponible}).`,
        });
        return;
      }
      setCarrito((prev) => prev.map((i) => (i.traje_id === ya.traje_id ? { ...i, cantidad: nueva } : i)));
    } else {
      setCarrito((prev) => [
        ...prev,
        {
          traje_id: variante.traje_id,
          nombre: reservaGrupo.nombre,
          talla: variante.talla,
          color: variante.color,
          cantidad,
          cantidad_max: Number(variante.cantidad_disponible),
          precio: variante.precio || 0,
          prendas: Array.isArray(variante.prendas) ? variante.prendas.map((p) => p.nombre_prenda) : [],
        },
      ]);
    }
    toast.current?.show({ severity: "success", summary: "Agregado", detail: "Traje agregado a la reserva" });
    setShowReserva(false);
  };

  const actualizarCantidadCarrito = (traje_id, val) => {
    setCarrito((prev) => prev.map((i) => (i.traje_id === traje_id ? { ...i, cantidad: Number(val || 0) } : i)));
  };
  const quitarDelCarrito = (traje_id) => setCarrito((prev) => prev.filter((i) => i.traje_id !== traje_id));

  const reservarTodo = async () => {
    if (!user?.usuario_id) {
      toast.current?.show({ severity: "warn", summary: "Sesión", detail: "Vuelve a iniciar sesión" });
      return;
    }
    if (carrito.length === 0) {
      toast.current?.show({ severity: "info", summary: "Vacío", detail: "Agrega trajes a la reserva" });
      return;
    }
    const excedidos = carrito.filter((i) => i.cantidad < 1 || i.cantidad > i.cantidad_max);
    if (excedidos.length) {
      const msg = excedidos.map((x) => `${x.nombre} (sol: ${x.cantidad}, disp: ${x.cantidad_max})`).join(" | ");
      setModalAlerta({ visible: true, mensaje: `Stock insuficiente: ${msg}` });
      return;
    }

    const token = localStorage.getItem("token");
    try {
      await axios.post(
        `${API_BASE}/reservas`,
        {
          usuario_id: user.usuario_id,
          items: carrito.map((i) => ({ traje_id: i.traje_id, cantidad: i.cantidad })),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.current?.show({ severity: "success", summary: "Reserva registrada", detail: "Tienes 12h para fletar" });
      setCarrito([]);
      setShowCarrito(false);
      fetchCatalogo();
      fetchMisReservas();
    } catch (err) {
      toast.current?.show({
        severity: "error",
        summary: "Error",
        detail: err.response?.data?.error || "No se pudo reservar",
      });
    }
  };

  const acceptLogout = () => {
    setConfirmLogout(false);
    logoutUser();
  };
  const rejectLogout = () => setConfirmLogout(false);

  // -------------------- Styles --------------------
  const styles = {
    page: {
      minHeight: "100vh",
      width: "100%",
      background: "linear-gradient(120deg, #ffe6b8 0%, #a9411d 100%)",
      boxSizing: "border-box",
      position: "relative",
      overflowX: "hidden",
      fontFamily:
        "'Inter', system-ui, -apple-system, Segoe UI, Roboto, 'Helvetica Neue', Arial, 'Noto Sans', 'Liberation Sans', 'Apple Color Emoji','Segoe UI Emoji','Segoe UI Symbol', 'Noto Color Emoji', sans-serif",
      paddingBottom: "calc(64px + env(safe-area-inset-bottom, 0))",
    },
    
    header: {
      width: "100%",
      backgroundImage: `url(${HEADER_BG})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      height: 210,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      top: 0,
      left: 0,
      boxShadow: "0 6px 24px #0003",
      borderBottom: "4px solid #b94125",
      zIndex: 2,
    },
    gridWrap: { maxWidth: 1500, margin: "2.2rem auto 0 auto", padding: "0 1.2rem" },
    card: {
      background: "#fffdf7",
      borderRadius: 18,
      boxShadow: "0 8px 26px #b2231214",
      padding: "1.2rem 1rem",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      minHeight: 440,
      transition: "box-shadow .18s, transform .18s",
      position: "relative",
    },
    mediaBox: {
      width: "100%",
      height: 260,
      marginBottom: "0.9rem",
      borderRadius: 14,
      background: "#f3ead9",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      border: "2px solid #e5d197",
      position: "relative",
    },
    img: { width: "100%", height: "100%", objectFit: "contain", borderRadius: 12 },
    title: { fontSize: "1.15rem", fontWeight: 800, marginBottom: 6, color: "#b22312", letterSpacing: ".3px" },
    label: { color: "#6b4a27", fontWeight: 700 },
    chip: {
      display: "inline-block",
      margin: "0 6px 6px 0",
      padding: "3px 10px",
      borderRadius: 999,
      background: "#fbe5bb",
      color: "#b22312",
      border: "1.5px solid #b2231240",
      fontSize: 13,
      lineHeight: 1,
    },
    cartButton: {
      position: "fixed",
      top: 22,
      right: 22,
      zIndex: 6,
      borderRadius: 14,
      boxShadow: "0 2px 10px #0002",
      fontWeight: 800,
    },
    cartBadge: {
      position: "absolute",
      top: -6,
      right: -6,
      background: "#ef4444",
      color: "#fff",
      borderRadius: 999,
      fontSize: 12,
      padding: "2px 7px",
      minWidth: 22,
      textAlign: "center",
      fontWeight: 800,
      boxShadow: "0 2px 6px #0003",
    },
  };

  const totalItemsCarrito = carrito.reduce((s, i) => s + Number(i.cantidad || 0), 0);
  const totalMontoCarrito = carrito
    .reduce((s, i) => s + Number(i.precio || 0) * Number(i.cantidad || 0), 0)
    .toFixed(2);

  return (
    <>
      <style>{`
        html, body { margin:0; padding:0; box-sizing:border-box; overflow-x:hidden; width:100%; }
        #root, .App { width:100%; }

        .catalogo-header { height: 210px; }

        .catalogo-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 1.6rem;
          margin: 0 auto;
        }

        .catalogo-card:hover { box-shadow: 0 12px 28px #b2231226; transform: translateY(-2px) scale(1.012); }

        .reservas-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 1.1rem;
        }
        .reservas-grid .catalogo-card { padding: 1rem; min-height: unset; }

        /* Indicador/CTA sobre media 3D */
        .media-clickable { cursor: zoom-in; }
        .badge-360 {
          position: absolute; right: 10px; bottom: 10px;
          background: rgba(0,0,0,.55); color: #fff; font-weight: 700;
          padding: 6px 10px; border-radius: 999px; font-size: 12px;
          display: flex; align-items:center; gap: 6px;
          box-shadow: 0 4px 10px #0003;
          user-select: none; pointer-events: none; /* solo informativa */
        }

        /* Overlay 360° fullscreen */
        .viewer-360-overlay {
          position: fixed; inset: 0; z-index: 9999;
          background: rgba(0,0,0,.85);
          display: flex; flex-direction: column;
        }
        .viewer-360-header {
          display: flex; align-items: center; justify-content: space-between;
          gap: .5rem; padding: 10px 14px;
          color: #fff; background: linear-gradient(180deg, rgba(0,0,0,.6), rgba(0,0,0,.2));
          border-bottom: 1px solid rgba(255,255,255,.1);
        }
        .viewer-360-title { font-weight: 800; letter-spacing: .4px; font-size: 1rem; }
        .viewer-360-canvas { flex: 1; min-height: 0; }
        .viewer-360-hint {
          position: absolute; left: 12px; bottom: 12px;
          color: #fff; font-size: 12px; opacity: .8; background: rgba(0,0,0,.35);
          padding: 6px 10px; border-radius: 999px;
        }

        @media (max-width: 900px) {
          .catalogo-grid, .reservas-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div style={styles.page}>
        <Toast ref={toast} />

        {/* Botón flotante Carrito */}
        <div style={{ position: "relative" }}>
          <Button
            label="Carrito"
            icon="pi pi-shopping-cart"
            className="p-button-rounded p-button-help"
            style={styles.cartButton}
            onClick={() => setShowCarrito(true)}
          />
          {totalItemsCarrito > 0 && <span style={styles.cartBadge}>{totalItemsCarrito}</span>}
        </div>

        <ConfirmDialog
          visible={confirmLogout}
          onHide={() => setConfirmLogout(false)}
          message="¿Seguro que deseas cerrar sesión?"
          header="Confirmar"
          icon="pi pi-exclamation-triangle"
          accept={acceptLogout}
          reject={() => setConfirmLogout(false)}
          acceptLabel="Sí, cerrar sesión"
          rejectLabel="Cancelar"
        />

        {/* HEADER */}
        <div className="catalogo-header" style={styles.header} />

        {/* Panel lateral */}
        <div className="side-panel" style={{ position: "absolute", top: 25, left: 30, display: "flex", flexDirection: "column", gap: "0.7rem", zIndex: 5 }}>
          <span
            className="welcome-chip"
            style={{
              background: "#ffe14d",
              color: "#b22312",
              fontWeight: 800,
              borderRadius: 13,
              padding: "0.5rem 1.2rem",
              boxShadow: "0 2px 8px #0001",
              fontSize: "1rem",
              whiteSpace: "nowrap",
            }}
          >
            {user?.nombre ? `Bienvenid@, ${user.nombre}` : "Invitad@"}
          </span>
          <Button label="Mis reservas" icon="pi pi-list" className="p-button-rounded p-button-warning" style={{ fontWeight: 700, width: 200 }} onClick={() => setShowReservas(true)} />
          <Button label="Cerrar sesión" icon="pi pi-sign-out" className="p-button-rounded p-button-danger" style={{ fontWeight: 700, width: 200 }} onClick={() => setConfirmLogout(true)} />
        </div>

        {/* Catálogo */}
        <div style={styles.gridWrap}>
          <h2
            style={{
              textAlign: "center",
              marginBottom: "1.6rem",
              color: "#b94125",
              letterSpacing: "0.6px",
              fontWeight: 900,
              fontSize: "clamp(1.4rem, 2.5vw, 1.9rem)",
            }}
          >
            Catálogo de trajes folklóricos
          </h2>

          <div className="catalogo-grid">
            {grupos.map((grupo) => {
              const isCuecaMujer = grupo.nombre?.toLowerCase() === "cueca mujer";
              const isCuecaVaron = grupo.nombre?.toLowerCase() === "cueca varon";

              const openIf360 = () => {
                if (isCuecaMujer) open360(grupo.nombre, GLB_CUECA_MUJER);
                else if (isCuecaVaron) open360(grupo.nombre, GLB_CUECA_VARON);
              };

              return (
                <div key={grupo.nombre} className="catalogo-card" style={styles.card}>
                  <div
                    className={`media-box ${isCuecaMujer || isCuecaVaron ? "media-clickable" : ""}`}
                    style={styles.mediaBox}
                    onClick={openIf360}
                  >
                    {isCuecaMujer ? (
                      <Viewer3D url={GLB_CUECA_MUJER} />
                    ) : isCuecaVaron ? (
                      <Viewer3D url={GLB_CUECA_VARON} />
                    ) : grupo.imagenes && grupo.imagenes.length > 0 ? (
                      <img
                        src={grupo.imagenes[0]}
                        alt={grupo.nombre}
                        style={styles.img}
                        onError={(e) => (e.currentTarget.src = "https://via.placeholder.com/330x220?text=Sin+imagen")}
                      />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          background: "#ffe48144",
                          color: "#b22312",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          borderRadius: 12,
                          fontWeight: 700,
                        }}
                      >
                        Sin imagen
                      </div>
                    )}

                    {(isCuecaMujer || isCuecaVaron) && (
                      <div className="badge-360">
                        <i className="pi pi-arrows-alt" />
                        Ver 360°
                      </div>
                    )}
                  </div>

                  <div className="catalogo-title" style={styles.title}>{grupo.nombre}</div>

                  <div style={{ textAlign: "center", color: "#5b3f1c", marginBottom: 6 }}>
                    <span style={styles.label}>Prendas incluidas:</span>{" "}
                    {grupo.prendas?.length ? (
                      <div style={{ marginTop: 6 }}>
                        {grupo.prendas.map((n) => (
                          <span key={n} style={styles.chip}>
                            {n}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span style={{ opacity: 0.7 }}>—</span>
                    )}
                  </div>

                  <div style={{ fontSize: 14, color: "#6b4a27" }}>
                    <b>Total en stock:</b> <b>{grupo.total}</b>
                  </div>
                  <div style={{ fontSize: 14, color: "#6b4a27" }}>
                    <b>Precio:</b> <b>Bs. {grupo.precio}</b>
                  </div>

                  {/* Tallas con stock: e.g. S (3) · M (1) */}
                  <div style={{ fontSize: 14, color: "#6b4a27" }}>
                    <b>Tallas:</b>{" "}
                    {grupo.tallas?.length ? (
                      grupo.tallas.map((t) => (
                        <span key={t} style={styles.chip}>
                          {t} ({grupo.stockPorTalla?.[t] ?? 0})
                        </span>
                      ))
                    ) : (
                      <span style={{ opacity: 0.7 }}>Ninguna</span>
                    )}
                  </div>

                  <div style={{ fontSize: 14, marginBottom: 8, color: "#6b4a27" }}>
                    <b>Colores:</b>{" "}
                    {grupo.colores?.length ? (
                      grupo.colores.map((c) => (
                        <span
                          key={c}
                          style={{
                            ...styles.chip,
                            background: "#f8e1b2",
                            color: "#7e3c11",
                            borderColor: "#c88c2c50",
                          }}
                        >
                          {c}
                        </span>
                      ))
                    ) : (
                      <span style={{ opacity: 0.7 }}>Ninguno</span>
                    )}
                  </div>

                  <Button
                    label="Agregar a la reserva"
                    className="p-button-sm p-button-success"
                    style={{
                      width: "96%",
                      marginTop: "0.5rem",
                      background: "#b22312",
                      border: "none",
                      fontWeight: 800,
                      letterSpacing: ".6px",
                      borderRadius: 10,
                    }}
                    disabled={grupo.total === 0}
                    onClick={() => abrirReserva(grupo)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* MODAL agregar ítem */}
        <Dialog
          header={reservaGrupo?.nombre}
          visible={showReserva}
          style={{ width: "min(92vw, 480px)" }}
          onHide={() => setShowReserva(false)}
          footer={
            <>
              <Button label="Cancelar" className="p-button-text" onClick={() => setShowReserva(false)} />
              <Button label="Agregar" icon="pi pi-cart-plus" onClick={agregarAlCarrito} disabled={!tallaSeleccionada || !colorSeleccionado} />
            </>
          }
        >
          {reservaGrupo && (
            <>
              <div style={{ marginBottom: 10 }}>
                <b>Prendas incluidas:</b> {reservaGrupo.prendas?.length ? reservaGrupo.prendas.join(", ") : "—"}
              </div>

              <div className="p-field" style={{ marginBottom: 12 }}>
                <label htmlFor="talla">Talla:</label>
                <Dropdown
                  id="talla"
                  value={tallaSeleccionada}
                  options={reservaGrupo.tallas.map((t) => ({ label: t, value: t }))}
                  onChange={(e) => {
                    setTallaSeleccionada(e.value);
                    setColorSeleccionado("");
                    setCantidad(1);
                  }}
                  placeholder="Seleccione talla"
                  style={{ width: "100%", marginBottom: 6 }}
                />
              </div>

              <div className="p-field" style={{ marginBottom: 12 }}>
                <label htmlFor="color">Color:</label>
                <Dropdown
                  id="color"
                  value={colorSeleccionado}
                  options={coloresDisponibles().map((c) => ({ label: c, value: c }))}
                  onChange={(e) => {
                    setColorSeleccionado(e.value);
                    setCantidad(1);
                  }}
                  placeholder="Seleccione color"
                  style={{ width: "100%" }}
                  disabled={!tallaSeleccionada}
                />
              </div>

              <div style={{ marginBottom: 8 }}>
                <b>Stock disponible:</b> {stockDisponible()}
              </div>

              <div className="p-field" style={{ marginBottom: 8 }}>
                <label htmlFor="cantidad">
                  <b>Cantidad:</b>
                </label>
                <InputNumber
                  inputId="cantidad"
                  min={1}
                  max={stockDisponible() || 1}
                  value={cantidad}
                  onValueChange={(e) => setCantidad(e.value)}
                  disabled={!tallaSeleccionada || !colorSeleccionado}
                  style={{ width: "100%" }}
                />
              </div>

              {varianteSeleccionada() && (
                <>
                  <div>
                    <b>Precio unitario:</b> Bs. {varianteSeleccionada().precio}
                  </div>
                  <div style={{ marginTop: 6 }}>
                    <b>Subtotal:</b> Bs. {(cantidad * (varianteSeleccionada().precio || 0)).toFixed(2)}
                  </div>
                </>
              )}
            </>
          )}
        </Dialog>

        {/* MODAL DE ALERTA */}
        <Dialog
          header="No se puede reservar"
          visible={modalAlerta.visible}
          onHide={() => setModalAlerta({ visible: false, mensaje: "" })}
          footer={<Button label="OK" onClick={() => setModalAlerta({ visible: false, mensaje: "" })} />}
          style={{ width: "min(86vw, 350px)" }}
        >
          <div>{modalAlerta.mensaje}</div>
        </Dialog>

        {/* MODAL MIS RESERVAS */}
        <Dialog header="Mis Reservas" visible={showReservas} style={{ width: "min(92vw, 820px)" }} onHide={() => setShowReservas(false)}>
          {reservas.length === 0 ? (
            <p style={{ textAlign: "center" }}>No tienes reservas registradas.</p>
          ) : (
            <div className="reservas-grid">
              {reservas.map((r) => (
                <div key={r.reserva_id} className="catalogo-card" style={{ ...styles.card, minHeight: "unset" }}>
                  <div style={styles.title}>Reserva #{r.reserva_id}</div>
                  <div style={{ color: "#6b4a27" }}>
                    <b>Estado:</b> {r.estado}
                  </div>
                  <div style={{ color: "#6b4a27" }}>
                    <b>Fecha reserva:</b> {r.fecha_reserva}
                  </div>
                  <div style={{ color: "#6b4a27" }}>
                    <b>Expira:</b> {r.fecha_evento}
                  </div>
                  <div style={{ marginTop: 8, width: "100%" }}>
                    <b>Ítems:</b>
                    <ul>
                      {r.items?.map((it, i) => (
                        <li key={i}>
                          <b>{it.nombre}</b> | Talla: {it.talla || "-"} | Color: {it.color || "-"} | Cantidad: {it.cantidad}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {r.estado === "pendiente" && (
                    <Button
                      label="Cancelar"
                      className="p-button-danger p-button-sm"
                      style={{ width: "100%", marginTop: 8 }}
                      onClick={async () => {
                        const token = localStorage.getItem("token");
                        try {
                          await axios.patch(`${API_BASE}/reservas/${r.reserva_id}/cancelar`, {}, { headers: { Authorization: `Bearer ${token}` } });
                          toast.current?.show({ severity: "success", summary: "Cancelada", detail: "Reserva cancelada" });
                          fetchMisReservas();
                          fetchCatalogo();
                        } catch (err) {
                          toast.current?.show({ severity: "error", summary: "Error", detail: err.response?.data?.error || "No se pudo cancelar" });
                        }
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </Dialog>

        {/* MODAL CARRITO */}
        <Dialog
          header={`Tu reserva (${totalItemsCarrito} ítem${totalItemsCarrito === 1 ? "" : "s"})`}
          visible={showCarrito}
          style={{ width: "min(98vw, 900px)" }}
          onHide={() => setShowCarrito(false)}
          footer={
            <>
              <Button label="Seguir viendo" className="p-button-text" onClick={() => setShowCarrito(false)} />
              <Button label={`Confirmar reserva — Bs. ${totalMontoCarrito}`} icon="pi pi-check" className="p-button-success" onClick={reservarTodo} disabled={carrito.length === 0} />
            </>
          }
        >
          {carrito.length === 0 ? (
            <div style={{ textAlign: "center", padding: "1rem 0" }}>Aún no agregaste trajes.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#faf3e0" }}>
                    <th style={{ textAlign: "left", padding: 8 }}>Traje</th>
                    <th style={{ textAlign: "left", padding: 8 }}>Talla</th>
                    <th style={{ textAlign: "left", padding: 8 }}>Color</th>
                    <th style={{ textAlign: "left", padding: 8 }}>Prendas</th>
                    <th style={{ textAlign: "right", padding: 8 }}>Precio</th>
                    <th style={{ textAlign: "right", padding: 8 }}>Cantidad</th>
                    <th style={{ textAlign: "right", padding: 8 }}>Subtotal</th>
                    <th style={{ width: 60 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {carrito.map((i) => (
                    <tr key={i.traje_id} style={{ borderTop: "1px solid #eee" }}>
                      <td style={{ padding: 8 }}>{i.nombre}</td>
                      <td style={{ padding: 8 }}>{i.talla}</td>
                      <td style={{ padding: 8 }}>{i.color}</td>
                      <td style={{ padding: 8, maxWidth: 260 }}>
                        <small>{i.prendas?.length ? i.prendas.join(", ") : "—"}</small>
                      </td>
                      <td style={{ padding: 8, textAlign: "right" }}>Bs. {Number(i.precio || 0).toFixed(2)}</td>
                      <td style={{ padding: 8, textAlign: "right" }}>
                        <InputNumber value={i.cantidad} min={1} max={i.cantidad_max} onValueChange={(e) => actualizarCantidadCarrito(i.traje_id, e.value)} inputStyle={{ width: 80 }} />
                      </td>
                      <td style={{ padding: 8, textAlign: "right" }}>Bs. {(Number(i.precio || 0) * Number(i.cantidad || 0)).toFixed(2)}</td>
                      <td style={{ padding: 8, textAlign: "center" }}>
                        <Button icon="pi pi-times" className="p-button-rounded p-button-danger p-button-sm" onClick={() => quitarDelCarrito(i.traje_id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: "2px solid #eee" }}>
                    <td colSpan={6} style={{ textAlign: "right", padding: 8 }}>
                      <b>Total:</b>
                    </td>
                    <td style={{ textAlign: "right", padding: 8 }}>
                      <b>Bs. {totalMontoCarrito}</b>
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Dialog>

        {/* ---- Overlay FULLSCREEN 360° ---- */}
        {viewer360.open && viewer360.url && (
          <div className="viewer-360-overlay" role="dialog" aria-modal="true">
            <div className="viewer-360-header">
              <div className="viewer-360-title">{viewer360.title} — Vista 360°</div>
              <div style={{ display: "flex", gap: 8 }}>
                <Button
                  label="Cerrar"
                  icon="pi pi-times"
                  className="p-button-rounded p-button-danger p-button-sm"
                  onClick={close360}
                />
              </div>
            </div>
            <div className="viewer-360-canvas">
              <Viewer3D url={viewer360.url} />
            </div>
            <div className="viewer-360-hint">Arrastra para rotar • Pellizca/rueda para zoom • ESC para cerrar</div>
          </div>
        )}
      </div>
    </>
  );
};

export default CatalogoCliente;
