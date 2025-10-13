// frontend/src/api/client.js
import axios from 'axios';

// ====== baseURL ======
const baseURL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  'http://localhost:5000';

// ====== token: memoria + localStorage ======
let ACCESS_TOKEN = null;

// instancia principal con credenciales (cookies) siempre
const client = axios.create({
  baseURL,
  withCredentials: true, // ⬅️ SIEMPRE envía cookie HttpOnly al backend
  headers: { 'Content-Type': 'application/json' },
});

// aplicar/quitar Authorization en axios global y en la instancia
function applyAuthHeader(token) {
  const value = token ? `Bearer ${token}` : undefined;

  // instancia
  if (value) client.defaults.headers.common['Authorization'] = value;
  else delete client.defaults.headers.common['Authorization'];

  // axios global (lo usamos para /auth/refresh fuera del interceptor)
  if (value) axios.defaults.headers.common['Authorization'] = value;
  else delete axios.defaults.headers.common['Authorization'];
}

export const setAccessToken = (t) => {
  ACCESS_TOKEN = t || null;
  if (ACCESS_TOKEN) {
    localStorage.setItem('accessToken', ACCESS_TOKEN);
  } else {
    localStorage.removeItem('accessToken');
  }
  applyAuthHeader(ACCESS_TOKEN);
};

export const clearAccessToken = () => {
  ACCESS_TOKEN = null;
  localStorage.removeItem('accessToken');
  applyAuthHeader(null);
};

// Cargar token guardado (si existe) al iniciar
(() => {
  const saved = localStorage.getItem('accessToken');
  if (saved) {
    ACCESS_TOKEN = saved;
    applyAuthHeader(saved);
  }
})();

// ====== request: Authorization excepto en login/refresh ======
client.interceptors.request.use((config) => {
  // normaliza path para detectar rutas de auth
  const url = config.url || '';
  const path = (() => {
    try {
      return new URL(url, baseURL).pathname;
    } catch {
      return url; // por si viniera absoluta ya válida
    }
  })();

  const isAuthCall =
    path.startsWith('/api/auth/login') || path.startsWith('/api/auth/refresh');

  if (ACCESS_TOKEN && !isAuthCall) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${ACCESS_TOKEN}`;
  }
  // asegura credenciales en cualquier request (por si se sobrescribe)
  config.withCredentials = true;
  return config;
});

// ====== response: 401 -> intenta refresh UNA VEZ (salvo login/refresh) ======
client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const status = error?.response?.status;
    const original = error.config || {};
    const url = original.url || '';
    const path = (() => {
      try { return new URL(url, baseURL).pathname; } catch { return url; }
    })();

    const isAuthLogin = path.startsWith('/api/auth/login');
    const isAuthRefresh = path.startsWith('/api/auth/refresh');

    if (status === 401 && !original._retry && !isAuthLogin && !isAuthRefresh) {
      try {
        original._retry = true;

        // Pide nuevo access token usando la cookie de refresh (HttpOnly).
        // IMPORTANTE: enviar {} (no null) para evitar "null is not valid JSON".
        const rr = await axios.post(`${baseURL}/api/auth/refresh`, {}, {
          withCredentials: true,
          headers: { 'Content-Type': 'application/json' },
        });

        const newToken =
          rr.data?.data?.accessToken ||
          rr.data?.accessToken ||
          null;

        if (newToken) {
          setAccessToken(newToken); // persiste y aplica header
          original.headers = original.headers || {};
          original.headers.Authorization = `Bearer ${newToken}`;
          original.withCredentials = true;
          return client(original); // reintenta la petición original
        }
      } catch (_) {
        // refresh falló: limpiar y dejar propagar el 401 original
        clearAccessToken();
      }
    }

    return Promise.reject(error);
  }
);

export default client;
