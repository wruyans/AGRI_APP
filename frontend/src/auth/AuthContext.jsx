import React, { createContext, useContext, useEffect, useState } from 'react';
import client, { setAccessToken, clearAccessToken } from '../api/client';

const AuthCtx = createContext();

export function AuthProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [profile, setProfile] = useState(null);

  const isAuthenticated = !!profile;

  const login = async (email, password) => {
    try {
      const r = await client.post('/api/auth/login', { email, password });
      const accessToken = r.data?.data?.accessToken;
      const prof = r.data?.data?.profile;
      if (!accessToken || !prof) throw new Error('Respuesta de login inválida');

      setAccessToken(accessToken);
      setProfile(prof);
      return true;
    } catch (e) {
      // ⬇️ Propaga para que Login.jsx muestre el mensaje
      throw e;
    }
  };

  const logout = async () => {
    try { await client.post('/api/auth/logout'); } catch {}
    clearAccessToken();
    setProfile(null);
  };

  const hasRole = (code) => (profile?.roles || []).includes(code);

  useEffect(() => {
    (async () => {
      try {
        // intenta obtener un access nuevo con la cookie de refresh
        const rr = await client.post('/api/auth/refresh', null, { withCredentials: true });
        const t = rr.data?.data?.accessToken;
        if (t) {
          setAccessToken(t);
          const me = await client.get('/api/auth/me'); // ya con Authorization
          setProfile(me.data?.data);
        }
      } catch {
        // sin refresh válido, seguimos sin sesión
        clearAccessToken();
        setProfile(null);
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  return (
    <AuthCtx.Provider value={{ booting, isAuthenticated, profile, login, logout, hasRole }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
