import React, { useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useNavigate } from 'react-router-dom';

// Importa el logo (asumiendo que está en la misma carpeta)
import logo from "../assets/Logo.png";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();
  const emailRef = useRef(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      nav('/dashboard', { replace: true });
    } catch (err) {
      const status = err?.response?.status;
      const msg = status === 401
        ? 'Credenciales incorrectas. Vuelve a intentarlo.'
        : err?.response?.data?.message || err.message;

      setError(msg);

      if (status === 401) {
        setEmail('');
        setPassword('');
        setTimeout(() => emailRef.current?.focus(), 0);
      }
    } finally {
      setLoading(false);
    }
  };

  // Las clases de Tailwind CSS se aplican directamente en la propiedad `className`
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-100 p-4 font-sans">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow-lg">
        {/* Contenedor del logo */}
        <div className="mb-6 flex justify-center">
          <img className="h-20 w-20" src={logo} alt="Agri App Logo" />
        </div>

        {/* Encabezado del formulario */}
        <h1 className="mb-1 text-center text-3xl font-bold text-gray-800">
          Bienvenido a AgriApp
        </h1>
        <p className="mb-6 text-center text-sm text-gray-600">
          Gestiona tu campo con inteligencia.
        </p>

        {/* Campos del formulario */}
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Usuario</label>
            <input
              ref={emailRef}
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="text"
              required
              placeholder="Tu nombre de usuario"
              className="mt-1 block w-full rounded-md border-gray-300 p-2 text-sm shadow-sm focus:border-green-500 focus:ring-green-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Contraseña</label>
            <input
              value={password}
              onChange={e => setPassword(e.target.value)}
              type="password"
              required
              placeholder="Tu contraseña secreta"
              className="mt-1 block w-full rounded-md border-gray-300 p-2 text-sm shadow-sm focus:border-green-500 focus:ring-green-500"
            />
          </div>

       
          {!!error && <div className="text-red-600 text-sm mt-2">{error}</div>}
          
          {/* Botón de envío */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md border border-transparent bg-green-600 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
          >
            {loading ? 'Ingresando...' : 'Iniciar Sesión'}
          </button>
        </form>

      </div>
    </div>
  );
}
