import React, { useEffect, useState, useRef, Suspense } from "react";
import axios from "axios";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { Toast } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { useAuth } from "../context/authContext";

// 3D
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls, useGLTF, Environment, ContactShadows } from "@react-three/drei";

/* ======================= Constantes ======================= */
const API_BASE = "http://localhost:5000/api";
const HEADER_BG = process.env.PUBLIC_URL + "/images/BOLIVIA_CULTURE.jpg";

// Fondo ligeramente azul (coincide con fotos)
const CANVAS_BG = "#9fb4cf";
const HEMI_SKY = "#ffffff";
const HEMI_GROUND = "#9aa6b4";

// Rutas a modelos
const GLB_CUECA_MUJER = process.env.PUBLIC_URL + "/models/cueca_mujer.glb";
const GLB_CUECA_VARON = process.env.PUBLIC_URL + "/models/cueca_varon.glb";
useGLTF.preload?.(GLB_CUECA_MUJER);
useGLTF.preload?.(GLB_CUECA_VARON);

/* ======================= Utilitarios ======================= */
function parseDDMMYYYYHHmm(s) {
  if (!s) return null;
  const m = s.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
  if (!m) {
    const d = new Date(s);
    return isNaN(d) ? null : d;
  }
  return new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00`);
}
const now = () => new Date();

function agruparTrajesPorNombre(trajes) {
  const mapa = {};
  for (const traje of trajes) {
    if (!mapa[traje.nombre]) mapa[traje.nombre] = [];
    mapa[traje.nombre].push(traje);
  }
  const ordenTallas = ["S", "M", "L", "XL", "14", "12", "10", "8", "6", "4"];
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

/* ======================= 3D natural (sin brillo) ======================= */
function computeWorldBox(object) {
  const box = new THREE.Box3();
  object.updateMatrixWorld(true);
  object.traverse((child) => {
    if (child.isMesh || child.isSkinnedMesh) {
      const g = child.geometry;
      if (g && !g.boundingBox) g.computeBoundingBox();
      const childBox = new THREE.Box3()
        .copy(g.boundingBox || new THREE.Box3())
        .applyMatrix4(child.matrixWorld);
      box.union(childBox);
    }
  });
  return box;
}

function FitModel({ url, targetHeight = 2.0, onReady }) {
  const { camera, size, gl } = useThree();
  const { scene: loaded } = useGLTF(url);
  const groupRef = useRef();

  useEffect(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
    gl.physicallyCorrectLights = true;
    gl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    THREE.ColorManagement.enabled = true;

    gl.setClearColor(CANVAS_BG, 1);

    const fixMaterials = (root) => {
      root.traverse((obj) => {
        if (obj.isMesh || obj.isSkinnedMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const m = obj.material;
          if (!m) return;
          const tune = (mm) => {
            if (mm.map) mm.map.colorSpace = THREE.SRGBColorSpace;
            if (mm.emissiveMap) mm.emissiveMap.colorSpace = THREE.SRGBColorSpace;
            if ("roughness" in mm) mm.roughness = Math.min(0.95, Math.max(0.78, mm.roughness ?? 0.88));
            if ("metalness" in mm) mm.metalness = Math.min(0.05, Math.max(0.0, mm.metalness ?? 0.01));
            if ("envMapIntensity" in mm) mm.envMapIntensity = 0.08;
            if ("clearcoat" in mm) mm.clearcoat = 0;
            if ("sheen" in mm) mm.sheen = 0;
            if ("specularIntensity" in mm) mm.specularIntensity = 0.2;
            mm.needsUpdate = true;
          };
          Array.isArray(m) ? m.forEach(tune) : tune(m);
        }
      });
    };

    if (!loaded || !groupRef.current) return;

    groupRef.current.clear();
    const model = loaded.clone(true);
    fixMaterials(model);
    groupRef.current.add(model);

    let box = computeWorldBox(model);
    const offsetToFloor = -box.min.y;
    model.position.y += offsetToFloor;
    model.updateMatrixWorld(true);

    box = computeWorldBox(model);
    const rawHeight = Math.max(box.max.y - box.min.y, 1e-6);
    const scale = targetHeight / rawHeight;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);

    box = computeWorldBox(model);
    const width = box.max.x - box.min.x;
    const height = box.max.y - box.min.y;
    const targetY = height * 0.5;

    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const aspect = size.width / size.height;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const distV = (height / 2) / Math.tan(vFov / 2);
    const distH = (width / 2) / Math.tan(hFov / 2);
    let dist = Math.max(distV, distH) * 1.12;
    if (!isFinite(dist) || dist <= 0) dist = (targetHeight / 2) / Math.tan(vFov / 2) * 1.25;

    camera.position.set(0.15 * dist, targetY * 0.08, dist);
    camera.near = Math.max(0.01, dist * 0.01);
    camera.far = dist * 60;
    camera.lookAt(0, targetY * 0.95, 0);
    camera.updateProjectionMatrix();

    onReady?.({ targetY });
  }, [loaded, camera, size, targetHeight, onReady, gl]);

  useFrame((_, dt) => {
    if (groupRef.current) groupRef.current.rotation.y += dt * 0.22;
  });

  return <group ref={groupRef} />;
}

const Viewer3D = React.memo(function Viewer3D({ url }) {
  const targetHeight = 2.0;
  const [targetY, setTargetY] = useState(targetHeight * 0.5);

  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ fov: 30, near: 0.01, far: 1000, position: [0, 0, 6] }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        physicallyCorrectLights: true,
        outputColorSpace: THREE.SRGBColorSpace,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.0,
      }}
      shadows
      onCreated={({ gl }) => gl.setClearColor(CANVAS_BG, 1)}
      style={{ width: "100%", height: "100%" }}
    >
      <color attach="background" args={[CANVAS_BG]} />
      <ambientLight intensity={0.55} />
      <hemisphereLight skyColor={HEMI_SKY} groundColor={HEMI_GROUND} intensity={0.5} />
      <directionalLight castShadow position={[7, 10, 7]} intensity={0.7} shadow-mapSize={1024} shadow-bias={-0.00015} />
      <directionalLight position={[-6, 6, -8]} intensity={0.35} />
      <directionalLight position={[-8, 4, 8]} intensity={0.25} />

      <Suspense fallback={null}>
        <Environment preset="studio" background={false} intensity={0.12} />
        <FitModel url={url} targetHeight={targetHeight} onReady={({ targetY }) => setTargetY(targetY)} />
        <ContactShadows position={[0, 0.015, 0]} opacity={0.22} scale={10} blur={2.0} far={6} />
      </Suspense>

      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.6}
        zoomSpeed={0.7}
        target={[0, targetY, 0]}
        minDistance={1.2}
        maxDistance={20}
      />
    </Canvas>
  );
});

/* ======================= 2D: Galería + Lupa ======================= */
function LensMagnifier({ src, radius = 160, zoom = 2.5, visible, mouse, imgRect }) {
  if (!visible || !mouse || !imgRect) return null;

  const size = radius * 2;
  const gap = 14; // separación vertical entre el cursor y la burbuja

  // Posición del *punto* que se magnifica (exactamente donde está el cursor)
  const curX = mouse.x;
  const curY = mouse.y;

  // Centro deseado de la burbuja: justo por encima del cursor
  const desiredCx = curX;
  const desiredCy = curY - (radius + gap);

  // Limitar el centro de la burbuja para que no se salga de la imagen
  const minCx = imgRect.left + radius;
  const maxCx = imgRect.right - radius;
  const minCy = imgRect.top + radius;
  const maxCy = imgRect.bottom - radius;

  const cx = Math.max(minCx, Math.min(desiredCx, maxCx));
  const cy = Math.max(minCy, Math.min(desiredCy, maxCy));

  // Punto del cursor relativo a la imagen (para el área magnificada)
  const relX = ((curX - imgRect.left) / imgRect.width) * 100;
  const relY = ((curY - imgRect.top) / imgRect.height) * 100;

  return (
    <div
      style={{
        position: "fixed",
        pointerEvents: "none",
        width: size,
        height: size,
        left: cx - radius,
        top: cy - radius,
        borderRadius: "50%",
        boxShadow:
          "0 12px 30px rgba(0,0,0,.35), inset 0 0 0 2px rgba(255,255,255,.85)",
        backgroundImage: `url(${src})`,
        backgroundRepeat: "no-repeat",
        // La lupa muestra exactamente lo que hay debajo del cursor
        backgroundPosition: `${relX}% ${relY}%`,
        backgroundSize: `${imgRect.width * zoom}px ${imgRect.height * zoom}px`,
        zIndex: 10000,
        willChange: "transform",
        transform: "translateZ(0)", // suaviza el movimiento
      }}
    />
  );
}


function ZoomableImage({ src, alt = "", zoomEnabled, onToggleZoom }) {
  const imgRef = useRef(null);
  const [mouse, setMouse] = useState(null);
  const [imgRect, setImgRect] = useState(null);
  const [zoom, setZoom] = useState(2.5);
  const [lensRadius, setLensRadius] = useState(160);

  useEffect(() => {
    const updateRect = () => {
      if (imgRef.current) setImgRect(imgRef.current.getBoundingClientRect());
    };
    updateRect();
    window.addEventListener("resize", updateRect);
    return () => window.removeEventListener("resize", updateRect);
  }, []);

  useEffect(() => {
    if (!zoomEnabled) setMouse(null);
  }, [zoomEnabled]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        borderRadius: 12,
      }}
      onMouseMove={(e) => {
        if (!zoomEnabled || !imgRef.current) return;
        setImgRect(imgRef.current.getBoundingClientRect());
        setMouse({ x: e.clientX, y: e.clientY });
      }}
      onMouseLeave={() => setMouse(null)}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        style={{ position: "absolute", inset: 0, margin: "auto", maxWidth: "100%", maxHeight: "100%", objectFit: "contain", userSelect: "none" }}
        onError={(e) => (e.currentTarget.src = "https://via.placeholder.com/640x480?text=Sin+imagen")}
      />
      <LensMagnifier src={src} radius={lensRadius} zoom={zoom} visible={zoomEnabled} mouse={mouse} imgRect={imgRect} />
      <div style={{ position: "absolute", right: 10, bottom: 10, display: "flex", gap: 6 }}>
        <Button className="p-button-rounded p-button-text p-button-secondary" icon={zoomEnabled ? "pi pi-times" : "pi pi-search"} tooltip={zoomEnabled ? "Salir lupa" : "Activar lupa"} onClick={onToggleZoom} />
        <Button className="p-button-rounded p-button-text p-button-secondary" icon="pi pi-search-plus" tooltip="Más zoom" onClick={() => setZoom((z) => Math.min(6, z + 0.4))} />
        <Button className="p-button-rounded p-button-text p-button-secondary" icon="pi pi-search-minus" tooltip="Menos zoom" onClick={() => setZoom((z) => Math.max(1.2, z - 0.4))} />
        <Button className="p-button-rounded p-button-text p-button-secondary" icon="pi pi-refresh" tooltip="Tamaño de lente por defecto" onClick={() => { setZoom(2.5); setLensRadius(160); }} />
      </div>
    </div>
  );
}

function ImageGalleryModal({ open, onClose, images = [], initialIndex = 0, title = "" }) {
  const [index, setIndex] = useState(initialIndex);
  const [zoomMode, setZoomMode] = useState(false);

  useEffect(() => {
    setIndex(initialIndex);
    setZoomMode(false);
  }, [initialIndex, open]);

  if (!open) return null;
  const active = images[index] || "";

  return (
    <div className="gallery-overlay" role="dialog" aria-modal="true" style={styles.gallery.overlay}>
      <div style={styles.gallery.window}>
        <div style={styles.gallery.header}>
          <div style={{ fontWeight: 800 }}>{title || "Vista del traje"}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <Button label={zoomMode ? "Salir lupa" : "Lupa"} icon={zoomMode ? "pi pi-times" : "pi pi-search"} className="p-button-rounded p-button-info p-button-sm" onClick={() => setZoomMode((z) => !z)} />
            <Button label="Cerrar" icon="pi pi-times" className="p-button-rounded p-button-danger p-button-sm" onClick={onClose} />
          </div>
        </div>

        <div style={styles.gallery.body}>
          <div style={styles.gallery.thumbs}>
            {images.map((src, i) => (
              <div
                key={i}
                onClick={() => setIndex(i)}
                style={{
                  ...styles.gallery.thumbItem,
                  borderColor: i === index ? "#b22312" : "#e5e7eb",
                  boxShadow: i === index ? "0 0 0 2px #b2231226 inset" : "none",
                }}
              >
                <img src={src} alt={`mini-${i}`} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 8 }} onError={(e) => (e.currentTarget.src = "https://via.placeholder.com/80x80?text=No+img")} />
              </div>
            ))}
          </div>

          <div style={styles.gallery.main}>
            <ZoomableImage src={active} alt={title} zoomEnabled={zoomMode} onToggleZoom={() => setZoomMode((z) => !z)} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ======================= Componente principal ======================= */
const CatalogoCliente = () => {
  const { user, logoutUser } = useAuth();
  const toast = useRef(null);

  const [grupos, setGrupos] = useState([]);

  // Reserva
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
  const [bloqueo, setBloqueo] = useState({ activo: false, mensaje: "" });

  // 360 overlay
  const [viewer360, setViewer360] = useState({ open: false, url: null, title: "" });
  const open360 = (title, url) => setViewer360({ open: true, url, title });
  const close360 = () => setViewer360({ open: false, url: null, title: "" });

  // Galería 2D
  const [gallery, setGallery] = useState({ open: false, images: [], index: 0, title: "" });

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === "Escape") {
        close360();
        if (gallery.open) setGallery((g) => ({ ...g, open: false }));
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [gallery.open]);

  useEffect(() => {
    document.body.style.overflow = viewer360.open || gallery.open ? "hidden" : "";
  }, [viewer360.open, gallery.open]);

  useEffect(() => {
    fetchCatalogo();
    fetchMisReservas();
    verificarBloqueoFletadoVencido();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchCatalogo();
        verificarBloqueoFletadoVencido();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.usuario_id]);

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

  const verificarBloqueoFletadoVencido = async () => {
    if (!user?.usuario_id) return;
    try {
      const token = localStorage.getItem("token");
      const { data } = await axios.get(`${API_BASE}/fletados`, {
        params: { estado: "pendiente" },
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      const miosVencidos = (data || []).filter((f) => {
        if (Number(f.usuario_id) !== Number(user.usuario_id)) return false;
        const limite = parseDDMMYYYYHHmm(f.fecha_devolucion);
        return limite && now() > limite;
      });

      if (miosVencidos.length > 0) {
        setBloqueo({
          activo: true,
          mensaje:
            "No puedes realizar nuevas reservas porque tienes una devolución pendiente con fecha excedida. Por favor, realiza la devolución para continuar.",
        });
      } else {
        setBloqueo({ activo: false, mensaje: "" });
      }
    } catch {
      toast.current?.show({
        severity: "warn",
        summary: "Aviso",
        detail: "No fue posible verificar si tienes devoluciones vencidas.",
      });
    }
  };

  /* --------- Reserva / Carrito --------- */
  const abrirReserva = (grupo) => {
    if (bloqueo.activo) {
      setModalAlerta({ visible: true, mensaje: bloqueo.mensaje });
      return;
    }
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

  const ajustarStockLocal = (items) => {
    if (!Array.isArray(items) || items.length === 0) return;
    setGrupos((prev) =>
      prev.map((g) => {
        let cambio = false;
        const nuevasVariantes = g.variantes.map((v) => {
          const it = items.find((x) => Number(x.traje_id) === Number(v.traje_id));
          if (!it) return v;
          cambio = true;
          return { ...v, cantidad_disponible: Math.max(0, Number(v.cantidad_disponible || 0) - Number(it.cantidad || 0)) };
        });
        if (!cambio) return g;

        const total = nuevasVariantes.reduce((s, v) => s + Number(v.cantidad_disponible || 0), 0);
        const ordenTallas = ["S", "M", "L", "XL", "14", "12", "10", "8", "6", "4"];
        const tallas = ordenTallas.filter((t) => nuevasVariantes.some((v) => v.talla === t));
        const stockPorTalla = {};
        tallas.forEach((t) => {
          stockPorTalla[t] = nuevasVariantes
            .filter((v) => v.talla === t)
            .reduce((s, v) => s + Number(v.cantidad_disponible || 0), 0);
        });

        const stockPorColor = {};
        nuevasVariantes.forEach((v) => {
          const c = (v.color || "").trim();
          if (!c) return;
          stockPorColor[c] = (stockPorColor[c] || 0) + Number(v.cantidad_disponible || 0);
        });

        const colores = Object.entries(stockPorColor)
          .filter(([, cant]) => Number(cant) > 0)
          .map(([c]) => c);

        return { ...g, variantes: nuevasVariantes, total, tallas, stockPorTalla, stockPorColor, colores };
      })
    );
  };

  const [carritoAbiertoDesdeBtn, setCarritoAbiertoDesdeBtn] = useState(false); // solo para UX

  const agregarAlCarrito = () => {
    if (bloqueo.activo) {
      setModalAlerta({ visible: true, mensaje: bloqueo.mensaje });
      return;
    }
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
        setModalAlerta({ visible: true, mensaje: `Supera el stock disponible (${variante.cantidad_disponible}).` });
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

    // si el usuario abrió el carrito con el botón, mantenlo abierto
    if (carritoAbiertoDesdeBtn) setShowCarrito(true);
  };

  const actualizarCantidadCarrito = (traje_id, val) => {
    setCarrito((prev) => prev.map((i) => (i.traje_id === traje_id ? { ...i, cantidad: Number(val || 0) } : i)));
  };
  const quitarDelCarrito = (traje_id) => setCarrito((prev) => prev.filter((i) => i.traje_id !== traje_id));

  const reservarTodo = async () => {
    if (bloqueo.activo) {
      setModalAlerta({ visible: true, mensaje: bloqueo.mensaje });
      return;
    }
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

      ajustarStockLocal(carrito.map((i) => ({ traje_id: i.traje_id, cantidad: i.cantidad })));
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

  /* ======================= Estilos ======================= */
  const stylesPage = styles.page;

  const totalItemsCarrito = carrito.reduce((s, i) => s + Number(i.cantidad || 0), 0);
  const totalMontoCarrito = carrito.reduce((s, i) => s + Number(i.precio || 0) * Number(i.cantidad || 0), 0).toFixed(2);

  /* ======================= Render ======================= */
  return (
    <>
      <style>{cssGlobal}</style>

      <div style={stylesPage}>
        <Toast ref={toast} />

        {/* Botón flotante Carrito */}
        <div style={{ position: "relative" }}>
          <Button
            label="Carrito"
            icon="pi pi-shopping-cart"
            className="p-button-rounded p-button-help"
            style={styles.cartButton}
            onClick={() => {
              setCarritoAbiertoDesdeBtn(true);
              setShowCarrito(true);
            }}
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

        {/* Aviso de bloqueo */}
        {bloqueo.activo && <div style={styles.blockWarn}>{bloqueo.mensaje}</div>}

        {/* Panel lateral */}
        <div className="side-panel" style={styles.sidePanel}>
          <span className="welcome-chip" style={styles.welcomeChip}>
            {user?.nombre ? `Bienvenid@, ${user.nombre}` : "Invitad@"}
          </span>
          <Button label="Mis reservas" icon="pi pi-list" className="p-button-rounded p-button-warning" style={{ fontWeight: 700, width: 200 }} onClick={() => setShowReservas(true)} />
          <Button label="Cerrar sesión" icon="pi pi-sign-out" className="p-button-rounded p-button-danger" style={{ fontWeight: 700, width: 200 }} onClick={() => setConfirmLogout(true)} />
        </div>

        {/* Catálogo */}
        <div style={styles.gridWrap}>
          <h2 style={styles.catalogTitle}>Catálogo de trajes folklóricos</h2>

          <div className="catalogo-grid">
            {grupos.map((grupo) => {
              const isCuecaMujer = grupo.nombre?.toLowerCase() === "cueca mujer";
              const isCuecaVaron = grupo.nombre?.toLowerCase() === "cueca varon";

              const handleCardClick = () => {
                if (isCuecaMujer) open360(grupo.nombre, GLB_CUECA_MUJER);
                else if (isCuecaVaron) open360(grupo.nombre, GLB_CUECA_VARON);
                else if (grupo.imagenes?.length) {
                  setGallery({ open: true, images: grupo.imagenes, index: 0, title: grupo.nombre });
                }
              };

              return (
                <div key={grupo.nombre} className="catalogo-card" style={styles.card} onClick={handleCardClick}>
                  <div
                    className={`media-box ${(isCuecaMujer || isCuecaVaron || (grupo.imagenes?.length > 0)) ? "media-clickable" : ""}`}
                    style={styles.mediaBox}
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
                      <div style={styles.noImgBox}>Sin imagen</div>
                    )}

                    {(isCuecaMujer || isCuecaVaron) && (
                      <div className="badge-360">
                        <i className="pi pi-arrows-alt" />
                        Ver 360°
                      </div>
                    )}
                    {!isCuecaMujer && !isCuecaVaron && grupo.imagenes?.length > 0 && (
                      <div className="badge-360" style={{ background: "rgba(0,0,0,.55)" }}>
                        <i className="pi pi-search" />
                        Ver imágenes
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

                  {/* Tallas */}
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

                  {/* Colores */}
                  <div style={{ fontSize: 14, marginBottom: 8, color: "#6b4a27" }}>
                    <b>Colores:</b>{" "}
                    {grupo.colores?.length ? (
                      grupo.colores.map((c) => (
                        <span key={c} style={{ ...styles.chip, background: "#f8e1b2", color: "#7e3c11", borderColor: "#c88c2c50" }}>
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
                    style={styles.addBtn}
                    disabled={grupo.total === 0 || bloqueo.activo}
                    onClick={(e) => {
                      e.stopPropagation();
                      abrirReserva(grupo);
                    }}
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
                <label htmlFor="cantidad"><b>Cantidad:</b></label>
                <InputNumber inputId="cantidad" min={1} max={stockDisponible() || 1} value={cantidad} onValueChange={(e) => setCantidad(e.value)} disabled={!tallaSeleccionada || !colorSeleccionado} style={{ width: "100%" }} />
              </div>

              {varianteSeleccionada() && (
                <>
                  <div><b>Precio unitario:</b> Bs. {varianteSeleccionada().precio}</div>
                  <div style={{ marginTop: 6 }}><b>Subtotal:</b> Bs. {(cantidad * (varianteSeleccionada().precio || 0)).toFixed(2)}</div>
                </>
              )}
            </>
          )}
        </Dialog>

        {/* MODAL DEL CARRITO (restaurado) */}
<Dialog
  header="Tu reserva"
  visible={showCarrito}
  className="cart-dialog"
  style={{ width: "min(92vw, 720px)" }}
  breakpoints={{ '960px': '85vw', '640px': '96vw' }}
  onHide={() => { setShowCarrito(false); setCarritoAbiertoDesdeBtn(false); }}
  footer={
    <div className="cart-footer">
      <div className="cart-total">Total: Bs. {totalMontoCarrito}</div>
      <div className="cart-footer-actions">
        <Button label="Cerrar" className="p-button-text p-button-secondary"
                onClick={() => { setShowCarrito(false); setCarritoAbiertoDesdeBtn(false); }} />
        <Button label="Reservar todo" icon="pi pi-check" className="p-button-success"
                onClick={reservarTodo} disabled={carrito.length === 0 || bloqueo.activo} />
      </div>
    </div>
  }
>
  {carrito.length === 0 ? (
    <p style={{ textAlign: "center", margin: "16px 0" }}>Tu carrito está vacío.</p>
  ) : (
    <div className="cart-items">
      {carrito.map((item) => (
        <div key={item.traje_id} className="cart-item">
          <div className="info">
            <div className="name">{item.nombre}</div>
            <div className="meta">Talla: {item.talla || "-"} | Color: {item.color || "-"} | Bs. {item.precio}</div>
          </div>

          <div className="qty">
            <span className="lbl">Cantidad</span>
            <InputNumber
              value={item.cantidad}
              min={1}
              max={item.cantidad_max}
              onValueChange={(e) => actualizarCantidadCarrito(item.traje_id, e.value)}
            />
          </div>

          <div className="line-total">Bs. {(item.precio * item.cantidad).toFixed(2)}</div>

          <div className="actions">
            <Button icon="pi pi-trash"
                    className="p-button-rounded p-button-text p-button-danger"
                    onClick={() => quitarDelCarrito(item.traje_id)} />
          </div>
        </div>
      ))}
    </div>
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
                  <div style={{ color: "#6b4a27" }}><b>Estado:</b> {r.estado}</div>
                  <div style={{ color: "#6b4a27" }}><b>Fecha reserva:</b> {r.fecha_reserva}</div>
                  <div style={{ color: "#6b4a27" }}><b>Expira:</b> {r.fecha_evento}</div>
                  <div style={{ marginTop: 8, width: "100%" }}>
                    <b>Ítems:</b>
                    <ul>
                      {r.items?.map((it, i) => (
                        <li key={i}><b>{it.nombre}</b> | Talla: {it.talla || "-"} | Color: {it.color || "-"} | Cantidad: {it.cantidad}</li>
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

        {/* Overlay FULLSCREEN 360° */}
        {viewer360.open && viewer360.url && (
          <div className="viewer-360-overlay" role="dialog" aria-modal="true">
            <div className="viewer-360-header">
              <div className="viewer-360-title">{viewer360.title} — Vista 360°</div>
              <div style={{ display: "flex", gap: 8 }}>
                <Button label="Cerrar" icon="pi pi-times" className="p-button-rounded p-button-danger p-button-sm" onClick={close360} />
              </div>
            </div>
            <div className="viewer-360-canvas">
              <Viewer3D url={viewer360.url} />
            </div>
            <div className="viewer-360-hint">Arrastra para rotar • Rueda/pellizca para zoom • ESC para cerrar</div>
          </div>
        )}

        {/* Ventana flotante Galería 2D */}
        <ImageGalleryModal open={gallery.open} onClose={() => setGallery((g) => ({ ...g, open: false }))} images={gallery.images} initialIndex={gallery.index} title={gallery.title} />
      </div>
    </>
  );
};

/* ======================= Estilos compartidos ======================= */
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
    cursor: "pointer",
  },
  mediaBox: {
    width: "100%",
    height: 260,
    marginBottom: "0.9rem",
    borderRadius: 14,
    background: CANVAS_BG, // ← azul suave
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    border: "2px solid #e5d197",
    position: "relative",
  },
  img: { width: "100%", height: "100%", objectFit: "contain", borderRadius: 12 },
  noImgBox: {
    width: "100%",
    height: "100%",
    background: "#ffe48144",
    color: "#b22312",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    fontWeight: 700,
  },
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
  addBtn: {
    width: "96%",
    marginTop: "0.5rem",
    background: "#b22312",
    border: "none",
    fontWeight: 800,
    letterSpacing: ".6px",
    borderRadius: 10,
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
  blockWarn: {
    maxWidth: 1500,
    margin: "10px auto 0",
    background: "#ffe0e0",
    color: "#971b1b",
    border: "1.5px solid #ef9a9a",
    padding: "10px 14px",
    borderRadius: 10,
    fontWeight: 700,
  },
  sidePanel: { position: "absolute", top: 25, left: 30, display: "flex", flexDirection: "column", gap: "0.7rem", zIndex: 5 },
  welcomeChip: {
    background: "#ffe14d",
    color: "#b22312",
    fontWeight: 800,
    borderRadius: 13,
    padding: "0.5rem 1.2rem",
    boxShadow: "0 2px 8px #0001",
    fontSize: "1rem",
    whiteSpace: "nowrap",
  },
  catalogTitle: {
    textAlign: "center",
    marginBottom: "1.6rem",
    color: "#b94125",
    letterSpacing: "0.6px",
    fontWeight: 900,
    fontSize: "clamp(1.4rem, 2.5vw, 1.9rem)",
  },
  gallery: {
    overlay: { position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.85)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 },
    window: { width: "min(1100px, 94vw)", height: "min(86vh, 900px)", background: "rgba(20, 20, 20, .7)", backdropFilter: "blur(2px)", borderRadius: 14, boxShadow: "0 30px 80px rgba(0,0,0,.45)", display: "flex", flexDirection: "column", overflow: "hidden", border: "1px solid rgba(255,255,255,.08)" },
    header: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", color: "#fff", background: "linear-gradient(180deg, rgba(0,0,0,.6), rgba(0,0,0,.2))", borderBottom: "1px solid rgba(255,255,255,.1)", fontWeight: 800 },
    body: { flex: 1, display: "grid", gridTemplateColumns: "120px 1fr", gap: 12, padding: 12, minHeight: 0 },
    thumbs: { display: "flex", flexDirection: "column", gap: 10, overflow: "auto" },
    thumbItem: { width: 100, height: 100, borderRadius: 10, border: "2px solid #e5e7eb", overflow: "hidden", background: "#fff", cursor: "pointer" },
    main: { position: "relative", background: "transparent", borderRadius: 12, overflow: "hidden" },
  },
};

const cssGlobal = `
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

  .media-clickable { cursor: zoom-in; }
  .badge-360 {
    position: absolute; right: 10px; bottom: 10px;
    background: rgba(0,0,0,.55); color: #fff; font-weight: 700;
    padding: 6px 10px; border-radius: 999px; font-size: 12px;
    display: flex; align-items:center; gap: 6px;
    box-shadow: 0 4px 10px #0003;
    user-select: none; pointer-events: none;
  }

  /* 360 overlay */
  .viewer-360-overlay { position: fixed; inset: 0; z-index: 9999; background: rgba(0,0,0,.85); display: flex; flex-direction: column; }
  .viewer-360-header { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: 10px 14px; color: #fff; background: linear-gradient(180deg, rgba(0,0,0,.6), rgba(0,0,0,.2)); border-bottom: 1px solid rgba(255,255,255,.1); }
  .viewer-360-title { font-weight: 800; letter-spacing: .4px; font-size: 1rem; }
  .viewer-360-canvas { flex: 1; min-height: 0; }
  .viewer-360-hint { position: absolute; left: 12px; bottom: 12px; color: #fff; font-size: 12px; opacity: .8; background: rgba(0,0,0,.35); padding: 6px 10px; border-radius: 999px; }

  @media (max-width: 1100px) {
    .gallery-window { width: 96vw; }
  }
  @media (max-width: 900px) {
    .catalogo-grid, .reservas-grid { grid-template-columns: 1fr; }
  }

  /* ===== Modal Carrito Responsivo ===== */
.cart-items{
  display: grid;
  gap: 10px;
}

.cart-item{
  display: grid;
  grid-template-columns: 1fr auto auto auto; /* info | qty | total | actions */
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid #eedcc2;
  border-radius: 10px;
  background: #fffaf1;
}

.cart-item .name{ font-weight: 800; color: #6b4a27; }
.cart-item .meta{ font-weight: 500; font-size: 13px; opacity: .9; }
.cart-item .qty .lbl{ display:block; font-size:12px; color:#6b4a27; margin-bottom:4px; }
.cart-item .line-total{ font-weight: 800; }
.cart-item .qty .p-inputnumber{ width: 120px; }

/* Footer del carrito */
.cart-footer{
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  gap: 12px;
}
.cart-total{ font-weight: 800; }
.cart-footer-actions .p-button{ margin-left: 8px; }

/* ===== Breakpoints ===== */
@media (max-width: 900px){
  .cart-item{ grid-template-columns: 1fr auto auto; } /* fusiona actions con total en la fila siguiente */
  .cart-item .actions{ justify-self: end; }
}

@media (max-width: 640px){
  .cart-dialog .p-dialog{ width: 96vw !important; }
  .cart-item{ grid-template-columns: 1fr 1fr; }
  .cart-item .qty{ grid-column: 1 / 2; justify-self: start; }
  .cart-item .line-total{ grid-column: 2 / 3; justify-self: end; }
  .cart-item .actions{ grid-column: 2 / 3; justify-self: end; }

  .cart-footer{ flex-direction: column; align-items: stretch; }
  .cart-footer-actions{ display:flex; gap:8px; }
  .cart-footer-actions .p-button{ flex:1; width: 100%; }
  .cart-total{ text-align: left; font-size: 1rem; }
}

@media (max-width: 380px){
  .cart-item{ grid-template-columns: 1fr; }
  .cart-item .qty,
  .cart-item .line-total,
  .cart-item .actions{ justify-self: start; }
  .cart-item .qty .p-inputnumber{ width: 100%; }
}

`;

export default CatalogoCliente;
