import React, { useState, useRef } from 'react';
import axios from 'axios';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Toast } from 'primereact/toast';
import { useNavigate } from 'react-router-dom';

const RegisterUser = () => {
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    ci: '',
    telefono: '',
    rol: 'cliente', // Puedes cambiar o dejar fijo
    contraseña: '',
  });

  const [loading, setLoading] = useState(false);
  const toast = useRef(null);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.nombre || !formData.apellido || !formData.ci || !formData.rol || !formData.contraseña) {
      toast.current.show({ severity: 'warn', summary: 'Campos incompletos', detail: 'Complete todos los campos obligatorios' });
      return;
    }

    setLoading(true);
    try {
      await axios.post('http://localhost:5000/api/users/register', formData);
      toast.current.show({ severity: 'success', summary: 'Registrado', detail: 'Usuario registrado con éxito' });
      navigate('/admin/manage-users');
    } catch (error) {
      const msg = error.response?.data?.error || 'Error al registrar usuario';
      toast.current.show({ severity: 'error', summary: 'Error', detail: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '500px', margin: 'auto', padding: '1rem' }}>
      <Toast ref={toast} />
      <h2>Registrar Nuevo Usuario</h2>

      <form onSubmit={handleSubmit} className="p-fluid">
        <label>Nombre*</label>
        <InputText name="nombre" value={formData.nombre} onChange={handleChange} required />

        <label>Apellido*</label>
        <InputText name="apellido" value={formData.apellido} onChange={handleChange} required />

        <label>Cédula*</label>
        <InputText name="ci" type="number" value={formData.ci} onChange={handleChange} required />

        <label>Teléfono</label>
        <InputText name="telefono" value={formData.telefono} onChange={handleChange} />

        <label>Rol*</label>
        <InputText name="rol" value={formData.rol} onChange={handleChange} required />

        <label>Contraseña*</label>
        <InputText name="contraseña" type="password" value={formData.contraseña} onChange={handleChange} required />

        <Button type="submit" label={loading ? 'Registrando...' : 'Registrar'} className="p-mt-3" disabled={loading} />

        <Button
          label="Volver"
          icon="pi pi-arrow-left"
          className="p-button-secondary p-mt-3"
          onClick={() => navigate('/admin/manage-users')}
          type="button"
        />
      </form>
    </div>
  );
};

export default RegisterUser;
