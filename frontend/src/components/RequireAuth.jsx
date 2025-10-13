import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function RequireAuth({ children, roles }) {
  const { booting, isAuthenticated, profile } = useAuth();
  const location = useLocation();

  // ⬇️ solo mostramos el loader si AÚN no estamos autenticados
  if (booting && !isAuthenticated) return <div>Cargando sesión…</div>;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (roles && roles.length) {
    const userRoles = profile?.roles || [];
    const allowed = roles.some(r => userRoles.includes(r));
    if (!allowed) return <div style={{ color: 'crimson' }}>No tienes permisos para ver esta sección.</div>;
  }
  return children;
}

