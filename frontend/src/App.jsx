// frontend/src/App.jsx
import React, { useState } from "react";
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
import LotesPage from "./pages/LotesPage"; // si no existe, puedes remover esta import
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

/* --------- Sidebar link styles --------- */
const linkBase =
  "flex items-center gap-2 px-3 py-2 rounded-md text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900";
const linkActive = "bg-green-50 text-green-700";

/* --------- Desktop Sidebar --------- */
function DesktopSidebar() {
  const { hasRole } = useAuth();

  return (
    <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-white border-r border-gray-200">
      <div className="h-14 flex items-center gap-2 px-4 border-b">
        <LeafLogo />
        <span className="text-lg font-semibold">AgriApp</span>
      </div>
      <nav className="p-2 space-y-1">
        <NavLink to="/dashboard" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Dashboard</NavLink>
        <NavLink to="/lotes/seguimiento" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Lotes</NavLink>
        <NavLink to="/siembras" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Siembras</NavLink>
        <NavLink to="/tareas" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Tareas</NavLink>
        <NavLink to="/items" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Items</NavLink>
        <NavLink to="/inventario/insumos" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Insumos</NavLink>
        <NavLink to="/inventario/movimientos" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Movimientos</NavLink>
        <NavLink to="/proveedores" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Proveedores</NavLink>
        <NavLink to="/incidencias" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Incidencias</NavLink>
        {hasRole("ADMIN") && (
          <NavLink to="/admin/users" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Usuarios</NavLink>
        )}
      </nav>
    </aside>
  );
}

/* --------- Mobile Sidebar (off-canvas) --------- */
function MobileSidebar({ open, onClose }) {
  const { hasRole } = useAuth();

  return (
    <>
      {/* Overlay */}
      <div
        className={`lg:hidden fixed inset-0 bg-black/40 z-40 transition-opacity ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />
      {/* Drawer */}
      <aside
        className={`lg:hidden fixed z-50 inset-y-0 left-0 w-64 bg-white border-r border-gray-200 transform transition-transform ${open ? "translate-x-0" : "-translate-x-full"}`}
        aria-hidden={!open}
      >
        <div className="h-14 flex items-center justify-between gap-2 px-4 border-b">
          <div className="flex items-center gap-2">
            <LeafLogo />
            <span className="text-lg font-semibold">AgriApp</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-2 text-gray-500 hover:bg-gray-100"
          >
            ✕
          </button>
        </div>
        <nav className="p-2 space-y-1">
          <NavLink onClick={onClose} to="/dashboard" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Dashboard</NavLink>
          <NavLink onClick={onClose} to="/lotes/seguimiento" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Lotes</NavLink>
          <NavLink onClick={onClose} to="/siembras" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Siembras</NavLink>
          <NavLink onClick={onClose} to="/tareas" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Tareas</NavLink>
          <NavLink onClick={onClose} to="/items" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Items</NavLink>
          <NavLink onClick={onClose} to="/inventario/insumos" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Insumos</NavLink>
          <NavLink onClick={onClose} to="/inventario/movimientos" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Movimientos</NavLink>
          <NavLink onClick={onClose} to="/proveedores" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Proveedores</NavLink>
          <NavLink onClick={onClose} to="/incidencias" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Incidencias</NavLink>
          {hasRole("ADMIN") && (
            <NavLink onClick={onClose} to="/admin/users" className={({isActive}) => `${linkBase} ${isActive?linkActive:""}`}>Usuarios</NavLink>
          )}
        </nav>
      </aside>
    </>
  );
}

/* --------- Topbar + Shell responsive --------- */
function AuthShell({ children }) {
  const { booting, isAuthenticated, profile, logout } = useAuth();
  const { pathname } = useLocation();
  const [openMobile, setOpenMobile] = useState(false);

  if (booting) return null;
  if (!isAuthenticated || pathname.startsWith("/login")) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebars */}
      <DesktopSidebar />
      <MobileSidebar open={openMobile} onClose={() => setOpenMobile(false)} />

      <main className="lg:ml-64">
        {/* Topbar */}
        <div className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 gap-3">
          {/* Burger solo en mobile */}
          <button
            onClick={() => setOpenMobile(true)}
            className="lg:hidden inline-flex items-center justify-center rounded-md p-2 text-gray-600 hover:bg-gray-100"
            aria-label="Abrir menú"
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>

          {/* Título de la página actual (opcional podrías leerlo del children) */}
          <div className="hidden sm:block text-sm font-medium text-gray-700 truncate">
            {pathname}
          </div>

          {/* Perfil + salir */}
          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm text-gray-600 max-w-[40ch] truncate">
              {profile?.email}
            </span>
            <button
              onClick={logout}
              className="inline-flex items-center rounded-md bg-red-600 text-white text-sm px-3 py-2 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
            >
              Cerrar Sesión
            </button>
          </div>
        </div>

        {/* Contenido */}
        <div className="p-4 md:p-6">{children}</div>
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
              path="/incidencias"
              element={
                <RequireAuth roles={["ADMIN","ENCARGADO","OPERARIO","ADMINISTRATIVO"]}>
                  <IncidenciasPage />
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
          </Routes>
        </AuthShell>
      </BrowserRouter>
    </AuthProvider>
  );
}
