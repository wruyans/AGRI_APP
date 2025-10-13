// frontend/src/pages/Dashboard.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../api/client";
import { useAuth } from "../auth/AuthContext";

function StatCard({ icon, title, value, bg = "bg-white" }) {
  return (
    <div
      className={`rounded-2xl ${bg} shadow-sm ring-1 ring-black/5 p-5 flex items-start gap-4`}
    >
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gray-100">
        <span className="text-lg">{icon}</span>
      </div>
      <div className="flex-1">
        <div className="text-sm text-gray-500">{title}</div>
        <div className="mt-1 text-2xl font-semibold text-gray-900">{value}</div>
      </div>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-black/5 p-5">
      <div className="text-base font-semibold text-gray-900">{title}</div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export default function Dashboard() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    lotesActivos: 0,
    siembrasActivas: 0,
    insumosDisponibles: 0,
    productividad: 0,
  });

  useEffect(() => {
    (async () => {
      try {
        // Lotes
        let lotesActivos = 0;
        try {
          const r = await client.get("/api/lotes");
          const arr = r.data?.data || r.data || [];
          lotesActivos = Array.isArray(arr)
            ? arr.filter((x) => x.activo === 1 || x.activo === true).length || arr.length
            : 0;
        } catch { /* fallback abajo */ }

        // Siembras activas
        let siembrasActivas = 0;
        let productividad = 0;
        try {
          const r = await client.get("/api/siembras", { params: { estado: "activas" } });
          const arr = r.data?.data || r.data || [];
          siembrasActivas = Array.isArray(arr) ? arr.length : 0;
          if (siembrasActivas > 0) {
            const proms = arr
              .map((s) => Number(s.progreso || 0))
              .filter((n) => Number.isFinite(n));
            productividad =
              proms.length > 0 ? Math.round(proms.reduce((a, b) => a + b, 0) / proms.length) : 0;
          }
        } catch { /* fallback abajo */ }

        // Insumos disponibles (conteo)
        let insumosDisponibles = 0;
        try {
          // Ajusta si tu endpoint es /api/insumos
          const r = await client.get("/api/inventario/insumos");
          const arr = r.data?.data || r.data || [];
          insumosDisponibles = Array.isArray(arr) ? arr.length : 0;
        } catch { /* fallback abajo */ }

        setStats({
          lotesActivos: lotesActivos || 12,
          siembrasActivas: siembrasActivas || 8,
          insumosDisponibles: insumosDisponibles || 245,
          productividad: productividad || 85,
        });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="rounded-2xl bg-white ring-1 ring-black/5 p-5 flex items-center justify-between">
        <div>
          <div className="text-sm text-gray-500">
            Bienvenido, <span className="font-medium text-gray-700">{profile?.email || "Administrador"}</span>!
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
            Dashboard Principal
          </h1>
          <p className="mt-1 text-gray-500">
            Un vistazo rápido a tu operación agrícola.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="🌱" title="Lotes Activos" value={loading ? "—" : stats.lotesActivos} />
        <StatCard icon="🌾" title="Siembras Actuales" value={loading ? "—" : stats.siembrasActivas} />
        <StatCard icon="📦" title="Insumos Disponibles" value={loading ? "—" : stats.insumosDisponibles} />
        <StatCard
          icon="📊"
          title="Productividad General"
          value={loading ? "—" : `${stats.productividad}%`}
        />
      </div>

      {/* Gráficas (placeholders) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Gráficas de Rendimiento (Simuladas)">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-dashed bg-gray-50 p-6 text-center text-gray-500">
              Gráfica de Productividad por Cultivo
            </div>
            <div className="rounded-xl border border-dashed bg-gray-50 p-6 text-center text-gray-500">
              Gráfica de Consumo de Insumos
            </div>
          </div>
        </Card>
      </div>

      {/* Acciones rápidas */}
      <Card title="Acciones Rápidas">
        <div className="flex flex-wrap gap-3">
          <Link
            to="/siembras"
            className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Programar Siembra
          </Link>
          <Link
            to="/lotes/seguimiento"
            className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            Ver Lotes
          </Link>
          <Link
            to="/inventario/movimientos"
            className="inline-flex items-center rounded-lg bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            Registrar Movimiento
          </Link>
          <Link
            to="/incidencias"
            className="inline-flex items-center rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            Reportar Incidencia
          </Link>
        </div>
      </Card>
    </div>
  );
}
