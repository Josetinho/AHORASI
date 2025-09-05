import React, { useState, useContext, useRef, useEffect } from 'react';
import { login } from '../services/authService';
import { AuthContext } from '../context/authContext';
import { Link, useNavigate } from 'react-router-dom';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';

const FONDO_IMG = process.env.PUBLIC_URL + '/images/login_img.png';

const Login = () => {
  const { loginUser } = useContext(AuthContext);
  const [ci, setCi] = useState('');
  const [contraseña, setContraseña] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useRef(null);

  // Aplica la clase para bloquear el scroll SOLO en login
  useEffect(() => {
    document.body.classList.add('no-scroll-login');
    return () => document.body.classList.remove('no-scroll-login');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const response = await login({ ci: Number(ci), contraseña });
    setLoading(false);
    if (response.token) {
      loginUser(response.user, response.token);
      setError('');
      if (response.user.rol === 'cliente') navigate('/catalogo');
      else if (response.user.rol === 'encargado') navigate('/gestion');
      else if (response.user.rol === 'admin') navigate('/admin/manage-users');
    } else {
      setError(response.error || 'Error en login');
      toast.current && toast.current.show({ severity: 'error', summary: 'Error', detail: response.error || 'Error en login', life: 2300 });
    }
  };

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      minHeight: '100vh',
      minWidth: '100vw',
      position: 'fixed',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10,
      overflow: 'hidden'
    }}>
      {/* Fondo con imagen y overlay */}
      <div style={{
        position: 'fixed',
        top: 0, left: 0, width: '100vw', height: '100vh',
        zIndex: 0,
        background: `url(${FONDO_IMG}) center/cover no-repeat`,
        filter: 'brightness(0.93) blur(0.4px)',
        opacity: 0.92,
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'fixed',
        top: 0, left: 0, width: '100vw', height: '100vh',
        zIndex: 1,
        background: 'linear-gradient(110deg, #ffe6b8bb 30%, #e6b889bb 90%)',
        pointerEvents: 'none',
      }} />
      {/* Login Card */}
      <div style={{
        zIndex: 3,
        position: "relative",
        background: "rgba(255,255,255,0.98)",
        borderRadius: 22,
        boxShadow: "0 12px 44px #0003",
        padding: "2.7rem 2.7rem 2.2rem 2.7rem",
        minWidth: 340,
        maxWidth: 400,
        width: "98%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center"
      }}>
        <Toast ref={toast} />
        <div style={{
          fontFamily: "'Oswald', Impact, Arial Black, sans-serif",
          color: "#b22312",
          fontWeight: 900,
          fontSize: "2rem",
          letterSpacing: 2,
          marginBottom: "1.5rem",
          textShadow: "0 2px 10px #e6a87c66"
        }}>
          Iniciar sesión
        </div>
        <form onSubmit={handleSubmit} style={{ width: "100%" }}>
          <span className="p-float-label" style={{ width: "100%", marginBottom: 25 }}>
            <InputText
              id="ci"
              type="number"
              value={ci}
              onChange={e => setCi(e.target.value)}
              required
              autoFocus
              className="p-inputtext-lg"
              style={{ width: "100%" }}
              disabled={loading}
            />
            <label htmlFor="ci">Cédula de Identidad</label>
          </span>
          <span className="p-float-label" style={{ width: "100%", marginBottom: 26 }}>
            <Password
              id="contraseña"
              value={contraseña}
              onChange={e => setContraseña(e.target.value)}
              required
              toggleMask
              feedback={false}
              className="p-inputtext-lg"
              style={{ width: "100%" }}
              disabled={loading}
            />
            <label htmlFor="contraseña">Contraseña</label>
          </span>
          {error && (
            <small className="p-error p-d-block p-mb-3" role="alert" style={{ display: 'block', marginBottom: 16 }}>
              {error}
            </small>
          )}
          <Button
            type="submit"
            label={loading ? "Ingresando..." : "Ingresar"}
            icon="pi pi-sign-in"
            className="p-button-lg p-button-raised p-button-primary"
            style={{
              width: "100%",
              fontWeight: 700,
              fontSize: "1.1rem",
              marginBottom: 13,
              borderRadius: 11
            }}
            loading={loading}
            disabled={loading}
          />
        </form>
        <p className="p-text-center" style={{ marginTop: 10, fontSize: 15, color: "#888" }}>
          ¿No tienes cuenta?{' '}
          <Link to="/register" style={{ color: "#b22312", fontWeight: 600 }}>
            Registrar nuevo usuario
          </Link>
        </p>
      </div>
      {/* Estilos para PrimeReact y focus */}
      <style>{`
        .p-float-label > input:focus ~ label, .p-float-label > .p-inputwrapper-focus ~ label {
          color: #1565c0 !important;
        }
        .p-password .p-inputtext { font-size: 1.09rem; }
        .p-error { color: #b22312 !important; font-weight: bold; }
        body.no-scroll-login {
          overflow: hidden !important;
          width: 100vw !important;
          height: 100vh !important;
          margin: 0 !important;
          padding: 0 !important;
        }
      `}</style>
    </div>
  );
};

export default Login;
