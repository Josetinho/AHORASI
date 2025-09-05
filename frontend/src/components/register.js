import React, { useState, useEffect } from 'react';
import { register } from '../services/authService';
import { Link } from 'react-router-dom';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';
import { Button } from 'primereact/button';

const FONDO_IMG = process.env.PUBLIC_URL + '/images/login_img.png';

const Register = () => {
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    ci: '',
    telefono: '',
    rol: 'cliente',
    contraseña: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Previene el scroll en el body SOLO en esta pantalla
  useEffect(() => {
    document.body.classList.add('no-scroll-login');
    return () => document.body.classList.remove('no-scroll-login');
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const response = await register(formData);
    if (response.user) {
      setMessage('Usuario registrado con éxito');
      setError('');
      setFormData({
        nombre: '',
        apellido: '',
        ci: '',
        telefono: '',
        rol: 'cliente',
        contraseña: '',
      });
    } else {
      setError(response.error || 'Error en el registro');
      setMessage('');
    }
  };

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        minHeight: '100vh',
        minWidth: '100vw',
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'inherit',
        zIndex: 10,
        overflow: 'hidden'
      }}
    >
      {/* Imagen de fondo opaca */}
      <div
        style={{
          position: 'fixed',
          top: 0, left: 0, width: '100vw', height: '100vh',
          zIndex: 0,
          background: `url(${FONDO_IMG}) center/cover no-repeat`,
          filter: 'brightness(0.92) blur(1.7px)',
          opacity: 0.92,
          pointerEvents: 'none',
        }}
      />
      {/* Overlay suave */}
      <div
        style={{
          position: 'fixed',
          top: 0, left: 0, width: '100vw', height: '100vh',
          zIndex: 1,
          background: 'linear-gradient(110deg, #ffe6b8cc 30%, #e6b889cc 90%)',
          pointerEvents: 'none',
        }}
      />
      {/* Card central */}
      <div
        className="p-card surface-ground shadow-3"
        style={{
          zIndex: 2,
          maxWidth: '440px',
          width: '100%',
          margin: '0 auto',
          padding: '2.3rem 2rem 2.1rem 2rem',
          borderRadius: 22,
          background: '#fffdfde0',
          boxShadow: '0 12px 36px #b2231220',
          position: 'relative'
        }}>
        <h2 style={{
          textAlign: "center",
          color: "#b22312",
          fontWeight: 900,
          letterSpacing: 2,
          marginBottom: "1.6rem",
          fontFamily: "'Oswald', Impact, Arial Black, sans-serif",
        }}>
          Registrar Usuario
        </h2>
        <form onSubmit={handleSubmit} className="p-fluid">
          <div className="p-field p-mb-3">
            <label htmlFor="nombre" className="p-d-block p-mb-2">Nombre</label>
            <InputText
              id="nombre"
              name="nombre"
              value={formData.nombre}
              onChange={handleChange}
              required
              className="p-inputtext-lg"
            />
          </div>
          <div className="p-field p-mb-3">
            <label htmlFor="apellido" className="p-d-block p-mb-2">Apellido</label>
            <InputText
              id="apellido"
              name="apellido"
              value={formData.apellido}
              onChange={handleChange}
              required
              className="p-inputtext-lg"
            />
          </div>
          <div className="p-field p-mb-3">
            <label htmlFor="ci" className="p-d-block p-mb-2">Cédula de Identidad</label>
            <InputText
              id="ci"
              name="ci"
              type="number"
              value={formData.ci}
              onChange={handleChange}
              required
              className="p-inputtext-lg"
            />
          </div>
          <div className="p-field p-mb-3">
            <label htmlFor="telefono" className="p-d-block p-mb-2">Teléfono</label>
            <InputText
              id="telefono"
              name="telefono"
              value={formData.telefono}
              onChange={handleChange}
              className="p-inputtext-lg"
            />
          </div>
          <div className="p-field p-mb-3">

           
          </div>
          <div className="p-field p-mb-4">
            <label htmlFor="contraseña" className="p-d-block p-mb-2">Contraseña</label>
            <Password
              id="contraseña"
              name="contraseña"
              value={formData.contraseña}
              onChange={handleChange}
              required
              toggleMask
              feedback={false}
              className="p-inputtext-lg"
            />
          </div>
          {message && <p className="p-text-success p-mb-3" style={{ color: '#3BB420' }}>{message}</p>}
          {error && <p className="p-text-danger p-mb-3" style={{ color: '#b22312' }}>{error}</p>}
          <Button
            label="Registrar"
            type="submit"
            className="p-button-lg p-button-rounded"
            style={{ width: '100%', marginTop: 5, fontWeight: 700 }}
          />
        </form>
        <p className="p-text-center p-mt-4" style={{ marginTop: 19 }}>
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="p-text-primary" style={{ color: "#b22312", fontWeight: 600 }}>
            Iniciar sesión
          </Link>
        </p>
      </div>
      {/* --- Bloquea el scroll completamente SOLO aquí --- */}
      <style>
        {`
          body.no-scroll-login {
            overflow: hidden !important;
            width: 100vw !important;
            height: 100vh !important;
            margin: 0 !important;
            padding: 0 !important;
          }
        `}
      </style>
    </div>
  );
};

export default Register;
