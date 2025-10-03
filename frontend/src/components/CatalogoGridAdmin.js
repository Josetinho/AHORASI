import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { Toast } from 'primereact/toast';

const API_BASE = 'http://localhost:5000/api';

const SLIDER_INTERVAL = 4000;

// Agrupa los trajes por nombre y prepara arrays + conteos por talla y color
function agruparTrajesPorNombre(trajes) {
  const mapa = {};
  for (const traje of trajes) {
    if (!mapa[traje.nombre]) mapa[traje.nombre] = [];
    mapa[traje.nombre].push(traje);
  }

  // mismo orden usado en CatalogoCliente.js
  const ORDEN_TALLAS = ['S', 'M', 'L', 'XL', '14', '12', '10', '8', '6', '4'];

  return Object.entries(mapa).map(([nombre, variantes]) => {
    // total disponible (ya viene descontado por reservas pendientes desde backend)
    const total = variantes.reduce((sum, t) => sum + Number(t.cantidad_disponible || 0), 0);

    // imágenes (compatibles con imagenes[] o imagen)
    const imagenes = variantes.reduce((arr, v) => {
      if (Array.isArray(v.imagenes) && v.imagenes.length) arr.push(...v.imagenes);
      else if (v.imagen) arr.push(v.imagen);
      return arr;
    }, []);

    // prendas únicas
    const prendas = variantes.reduce((all, v) => {
      if (Array.isArray(v.prendas)) {
        v.prendas.forEach(p => {
          if (!all.some(a => a.prenda_id === p.prenda_id)) all.push(p);
        });
      }
      return all;
    }, []);

    // ---- NUEVO: stock por talla y por color (como en CatalogoCliente.js)
    // tallas presentes (en el orden definido)
    const tallas = ORDEN_TALLAS.filter(t => variantes.some(v => v.talla === t));

    // stock por talla
    const stockPorTalla = {};
    tallas.forEach(t => {
      stockPorTalla[t] = variantes
        .filter(v => v.talla === t)
        .reduce((s, v) => s + Number(v.cantidad_disponible || 0), 0);
    });

    // stock por color
    const stockPorColor = {};
    variantes.forEach(v => {
      const c = (v.color || '').trim();
      if (!c) return;
      stockPorColor[c] = (stockPorColor[c] || 0) + Number(v.cantidad_disponible || 0);
    });
    const colores = Object.entries(stockPorColor)
      .filter(([, cant]) => Number(cant) > 0)
      .map(([c]) => c);

    return {
      nombre,
      total,
      variantes,
      imagenes,
      descripcion: variantes[0]?.descripcion,
      prendas,
      // para coincidir con la UI del cliente:
      tallas,
      colores,
      stockPorTalla,
      stockPorColor,
    };
  });
}

const CatalogoGridAdmin = () => {
  const [trajes, setTrajes] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [sliderIndex, setSliderIndex] = useState({});
  const toast = useRef(null);

  useEffect(() => {
    fetchCatalogo();

    // refresca cuando la pestaña vuelve visible (previsualización “en vivo”)
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchCatalogo();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setSliderIndex(prev => {
        const nuevo = { ...prev };
        grupos.forEach(grupo => {
          if (!grupo.imagenes || grupo.imagenes.length < 2) return;
          const i = prev[grupo.nombre] || 0;
          nuevo[grupo.nombre] = (i + 1) % grupo.imagenes.length;
        });
        return nuevo;
      });
    }, SLIDER_INTERVAL);
    return () => clearInterval(interval);
  }, [grupos]);

  const fetchCatalogo = async () => {
    const token = localStorage.getItem('token');
    try {
      const { data } = await axios.get(`${API_BASE}/catalogo`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTrajes(data);
      setGrupos(agruparTrajesPorNombre(data));
    } catch {
      toast.current?.show?.({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el catálogo' });
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(120deg, #ffe6b8 0%, #a9411d 100%)',
      boxSizing: 'border-box',
      padding: 0,
      margin: 0
    }}>
      <Toast ref={toast} />

      <h2 style={{
        textAlign: 'center',
        margin: '2.5rem 0 2rem 0',
        color: '#b94125',
        letterSpacing: '1px',
        fontWeight: 'bold',
        fontFamily: "'Oswald', Impact, Arial Black, sans-serif",
        fontSize: "2.2rem"
      }}>
        CATALOGO DE TRAJES FOLKLORICOS
      </h2>

      <div className="catalogo-grid-admin">
        {grupos.map(grupo => (
          <div key={grupo.nombre} className="catalogo-card-admin">
            {/* Imagen */}
            <div className="card-img-admin">
              {grupo.imagenes && grupo.imagenes.length > 0 ? (
                <img
                  src={grupo.imagenes[sliderIndex[grupo.nombre] || 0]}
                  alt={grupo.nombre}
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "18px" }}
                  onError={e => { e.currentTarget.src = "https://via.placeholder.com/400x250?text=Sin+imagen" }}
                />
              ) : (
                <div className="img-placeholder-admin">Sin imagen</div>
              )}
            </div>

            {/* Dots de slider */}
            {grupo.imagenes && grupo.imagenes.length > 1 && (
              <div className="slider-dots-admin">
                {grupo.imagenes.map((img, idx) =>
                  <div key={idx}
                    style={{
                      width: 11, height: 11, borderRadius: 8,
                      background: (sliderIndex[grupo.nombre] || 0) === idx ? "#b22312" : "#ffe14d",
                      border: "1px solid #fff",
                      margin: 2
                    }}
                  />
                )}
              </div>
            )}

            {/* Info */}
            <div className="card-title-admin">{grupo.nombre}</div>
            <div className="card-desc-admin">
              <b>Descripción:</b> {grupo.descripcion || "Sin descripción"}
            </div>
            {grupo.prendas && grupo.prendas.length > 0 && (
              <div className="card-prendas-admin">
                <b>Prendas:</b> {grupo.prendas.map(p => p.nombre_prenda).join(', ')}
              </div>
            )}

            <div className="card-detail-admin">
              <b>Total en stock:</b> <span>{grupo.total}</span>
            </div>

            {/* Tallas con cantidad (como en CatalogoCliente.js) */}
            <div className="card-detail-admin">
              <b>Tallas:</b>
              {grupo.tallas && grupo.tallas.length > 0 ? (
                grupo.tallas.map(t => (
                  <span key={t} className="tag-chip-admin">
                    {t} ({grupo.stockPorTalla?.[t] ?? 0})
                  </span>
                ))
              ) : (
                <span style={{ marginLeft: 6, opacity: 0.7 }}>—</span>
              )}
            </div>

            {/* Colores con cantidad (como en CatalogoCliente.js) */}
            <div className="card-detail-admin">
              <b>Colores:</b>
              {grupo.colores && grupo.colores.length > 0 ? (
                grupo.colores.map(c => (
                  <span key={c} className="tag-chip-color-admin">
                    {c} ({grupo.stockPorColor?.[c] ?? 0})
                  </span>
                ))
              ) : (
                <span style={{ marginLeft: 6, opacity: 0.7 }}>—</span>
              )}
            </div>

            <div className="card-detail-admin">
              <b>Precio:</b> Bs. <span>{grupo.variantes[0]?.precio ?? '-'}</span>
            </div>
          </div>
        ))}
      </div>

      <style>
        {`
        .catalogo-grid-admin {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(390px, 1fr));
          gap: 2.4rem;
          max-width: 1400px;
          margin: 0 auto 3rem auto;
          padding: 0 1.5rem;
        }
        .catalogo-card-admin {
          background: #fffdfa;
          border-radius: 22px;
          box-shadow: 0 8px 34px #b2231216;
          padding: 1.9rem 1.4rem 1.3rem 1.4rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          min-height: 530px;
          transition: box-shadow 0.18s, transform 0.18s;
          position: relative;
        }
        .catalogo-card-admin:hover {
          box-shadow: 0 12px 40px #b2231235;
          transform: translateY(-2px) scale(1.03);
        }
        .card-img-admin {
          width: 95%;
          max-width: 390px;
          height: 250px;
          margin-bottom: 1.0rem;
          border-radius: 18px;
          background: #faecd1;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          border: 2px solid #e5d197;
          position: relative;
        }
        .img-placeholder-admin {
          width: 100%;
          height: 100%;
          background: #ffe48144;
          color: #b22312;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 18px;
          font-weight: 600;
          font-size: 21px;
        }
        .slider-dots-admin {
          position: absolute;
          bottom: 8px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          z-index: 2;
        }
        .card-title-admin {
          font-size: 1.27rem;
          font-weight: bold;
          margin-bottom: 0.5rem;
          color: #b22312;
          font-family: 'Oswald', Impact, Arial Black, sans-serif;
        }
        .card-desc-admin {
          text-align: center;
          color: #83582d;
          margin-bottom: 0.6rem;
          font-size: 1rem;
        }
        .card-prendas-admin {
          font-size: 1rem;
          color: #513820;
          margin-bottom: 0.6rem;
        }
        .card-detail-admin {
          font-size: 1rem;
          margin: 0.16rem 0;
          color: #5a463b;
          display: flex;
          align-items: center;
          flex-wrap: wrap;
        }
        .tag-chip-admin {
          display: inline-block;
          margin: 0 7px 3px 6px;
          padding: 2.5px 15px;
          border-radius: 11px;
          background: #fbe5bb;
          color: #b22312;
          border: 1.5px solid #b2231240;
          font-weight: bold;
          font-size: 1.05rem;
        }
        .tag-chip-color-admin {
          display: inline-block;
          margin: 0 7px 3px 6px;
          padding: 2.5px 13px;
          border-radius: 11px;
          background: #e7e7fa;
          color: #423b67;
          border: 1.5px solid #b2231240;
          font-size: 1.03rem;
        }
        @media (max-width: 1050px) {
          .catalogo-grid-admin {
            grid-template-columns: 1fr;
            gap: 2.1rem;
          }
          .catalogo-card-admin {
            max-width: 96vw;
          }
        }
        `}
      </style>
    </div>
  );
};

export default CatalogoGridAdmin;
