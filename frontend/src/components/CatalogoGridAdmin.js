import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { Toast } from 'primereact/toast';

const API_BASE = 'http://localhost:5000/api';

const SLIDER_INTERVAL = 4000;

// Agrupa los trajes por nombre y prepara array de imágenes
function agruparTrajesPorNombre(trajes) {
  const mapa = {};
  for (const traje of trajes) {
    if (!mapa[traje.nombre]) mapa[traje.nombre] = [];
    mapa[traje.nombre].push(traje);
  }
  return Object.entries(mapa).map(([nombre, variantes]) => ({
    nombre,
    total: variantes.reduce((sum, t) => sum + t.cantidad_disponible, 0),
    variantes,
    imagenes: variantes.reduce((arr, v) => {
      if (v.imagenes && v.imagenes.length) arr.push(...v.imagenes);
      else if (v.imagen) arr.push(v.imagen);
      return arr;
    }, []),
    descripcion: variantes[0]?.descripcion,
    prendas: variantes.reduce((all, v) => {
      if (Array.isArray(v.prendas)) {
        v.prendas.forEach(p => {
          if (!all.some(a => a.prenda_id === p.prenda_id)) all.push(p);
        });
      }
      return all;
    }, [])
  }));
}

const CatalogoGridAdmin = () => {
  const [trajes, setTrajes] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [sliderIndex, setSliderIndex] = useState({});
  const toast = useRef(null);

  useEffect(() => {
    fetchCatalogo();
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
      toast.current.show({ severity: 'error', summary: 'Error', detail: 'No se pudo cargar el catálogo' });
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
                  onError={e => { e.target.src = "https://via.placeholder.com/400x250?text=Sin+imagen" }}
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
            <div className="card-detail-admin">
              <b>Tallas:</b>
              {[...new Set(grupo.variantes.map(v => v.talla))]
                .filter(Boolean)
                .map(t => (
                  <span key={t} className="tag-chip-admin">{t}</span>
                ))}
            </div>
            <div className="card-detail-admin">
              <b>Colores:</b>
              {[...new Set(grupo.variantes.map(v => v.color))]
                .filter(Boolean)
                .map(c => (
                  <span key={c} className="tag-chip-color-admin">{c}</span>
                ))}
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
          margin: 0 7px 3px 0;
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
          margin: 0 7px 3px 0;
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
