// frontend/src/App.jsx
import React, { useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  useLocation,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import RequireAuth from "./components/RequireAuth";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ItemsPage from "./pages/ItemsPage";
import TareasPage from "./pages/TareasPage";
import LotesPage from "./pages/LotesPage";
import SiembrasPage from "./pages/SiembrasPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AdminUserCreatePage from "./pages/AdminUserCreatePage";
import InsumosPage from "./pages/InsumosPage";
import MovimientosPage from "./pages/MovimientosPage";
import ProveedoresPage from "./pages/ProveedoresPage";
import LotesSeguimientoPage from "./pages/LotesSeguimientoPage";
import LoteHistorialPage from "./pages/LoteHistorialPage";
import IncidenciasPage from "./pages/IncidenciasPage";

/* --------- Logo inline --------- */
function LeafLogo({ className = "h-7 w-7 text-green-600" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M20.5 3.5c-7.5-.3-12.6 2.6-15.7 7.5-1.8 2.8-2.2 6.4.4 8.7 2.4 2.1 6.1 1.8 8.6-.5 4.8-4.5 7.2-9.7 6.7-15.7Z"
        fill="currentColor"
        opacity=".2"
      />
      <path
        d="M5 12.5c2.5-3.9 7.8-7.3 15.2-7.1M6 18c2.1-3.6 6.7-6.8 12.7-6.9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* --------- Sidebar --------- */
function Sidebar() {
  const { hasRole } = useAuth();

  const base =
    "flex items-center gap-2 px-3 py-2 rounded-md text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900";
  const active = "bg-green-50 text-green-700";

  return (
    <aside className="fixed inset-y-0 left-0 w-64 bg-white border-r border-gray-200">
      <div className="h-14 flex items-center gap-2 px-4 border-b">
        <LeafLogo />
        <span className="text-lg font-semibold">AgriApp</span>
      </div>

      <nav className="p-2 space-y-1">
        <NavLink to="/dashboard" className={({isActive}) => `${base} ${isActive?active:""}`}>Dashboard</NavLink>
        <NavLink to="/lotes/seguimiento" className={({isActive}) => `${base} ${isActive?active:""}`}>Lotes</NavLink>
        <NavLink to="/siembras" className={({isActive}) => `${base} ${isActive?active:""}`}>Siembras</NavLink>
        <NavLink to="/tareas" className={({isActive}) => `${base} ${isActive?active:""}`}>Tareas</NavLink>

        {/* ⬇️ NUEVO: enlace a Incidencias */}
        <NavLink to="/incidencias" className={({isActive}) => `${base} ${isActive?active:""}`}>Incidencias</NavLink>

        <NavLink to="/items" className={({isActive}) => `${base} ${isActive?active:""}`}>Items</NavLink>
        <NavLink to="/inventario/insumos" className={({isActive}) => `${base} ${isActive?active:""}`}>Insumos</NavLink>
        <NavLink to="/inventario/movimientos" className={({isActive}) => `${base} ${isActive?active:""}`}>Movimientos</NavLink>
        <NavLink to="/proveedores" className={({isActive}) => `${base} ${isActive?active:""}`}>Proveedores</NavLink>
        {hasRole("ADMIN") && (
          <NavLink to="/admin/users" className={({isActive}) => `${base} ${isActive?active:""}`}>Usuarios</NavLink>
        )}
      </nav>
    </aside>
  );
}

/* --------- Shell con topbar y (NUEVO) SSE de incidencias --------- */
function AuthShell({ children }) {
  const { booting, isAuthenticated, profile, logout } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isAuthenticated) return;
    let es;
    try {
      // Escucha incidencias en tiempo real
      es = new EventSource("/api/incidencias/stream", { withCredentials: true });
      es.addEventListener("incidencia", (ev) => {
        const data = (() => { try { return JSON.parse(ev.data || "{}"); } catch { return {}; }})();
        // Notificación nativa (si el usuario lo permite)
        if ("Notification" in window) {
          if (Notification.permission === "granted") {
            new Notification(`Incidencia: ${data.tipo || "Nueva"}`, {
              body: data.descripcion || "",
            });
          } else if (Notification.permission !== "denied") {
            Notification.requestPermission();
          }
        }
        // también podrías disparar un sonido o un toast aquí
        console.log("Incidencia recibida:", data);
      });
    } catch (e) {
      console.warn("SSE incidencias no disponible:", e?.message);
    }
    return () => { if (es) es.close(); };
  }, [isAuthenticated]);

  if (booting) return null;
  if (!isAuthenticated || pathname.startsWith("/login")) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />
      <main className="ml-64">
        {/* cabecera superior a la derecha: email + botón salir */}
        <div className="h-14 bg-white border-b border-gray-200 flex items-center justify-end px-4 gap-3">
          <span className="hidden sm:block text-sm text-gray-600">
            {profile?.email}
          </span>
          <button
            onClick={logout}
            className="inline-flex items-center rounded-md bg-red-600 text-white text-sm px-3 py-2 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
          >
            Cerrar Sesión
          </button>
        </div>

        {/* Contenido de páginas */}
        <div className="p-4">{children}</div>
      </main>
    </div>
  );
}

/* --------- App --------- */
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AuthShell>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/login" element={<Login />} />

            <Route
              path="/dashboard"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <Dashboard />
                </RequireAuth>
              }
            />

            <Route
              path="/items"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <ItemsPage />
                </RequireAuth>
              }
            />

            <Route
              path="/tareas"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <TareasPage />
                </RequireAuth>
              }
            />

            <Route
              path="/lotes/seguimiento"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <LotesSeguimientoPage />
                </RequireAuth>
              }
            />
            <Route
              path="/lotes/:id/historial"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <LoteHistorialPage />
                </RequireAuth>
              }
            />

            <Route
              path="/siembras"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <SiembrasPage />
                </RequireAuth>
              }
            />

            <Route
              path="/admin/users"
              element={
                <RequireAuth roles={["ADMIN"]}>
                  <AdminUsersPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin/users/new"
              element={
                <RequireAuth roles={["ADMIN"]}>
                  <AdminUserCreatePage />
                </RequireAuth>
              }
            />

            <Route
              path="/inventario/insumos"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <InsumosPage />
                </RequireAuth>
              }
            />
            <Route
              path="/inventario/movimientos"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <MovimientosPage />
                </RequireAuth>
              }
            />

            <Route
              path="/proveedores"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <ProveedoresPage />
                </RequireAuth>
              }
            />

            {/* ⬇️ NUEVO: ruta de Incidencias */}
            <Route
              path="/incidencias"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <IncidenciasPage />
                </RequireAuth>
              }
            />
          </Routes>
        </AuthShell>
      </BrowserRouter>
    </AuthProvider>
  );
}
