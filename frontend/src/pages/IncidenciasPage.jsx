// frontend/src/pages/IncidenciasPage.jsx
import React, { useEffect, useState } from 'react';
import client from '../api/client';
import IncidenciaReportButton from '../components/incidencias/IncidenciaReportButton';
import { useAuth } from '../auth/AuthContext';

export default function IncidenciasPage() {
  const { hasRole } = useAuth();
  const canClose = hasRole('ADMIN') || hasRole('ENCARGADO');

  const [rows, setRows] = useState([]);
  const [estado, setEstado] = useState('abierta');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [closing, setClosing] = useState({}); // { [id_incidencia]: true/false }

  const load = async () => {
    const params = {};
    if (estado) params.estado = estado;
    const r = await client.get('/api/incidencias', { params });
    setRows(r.data?.data || []);
  };

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [estado]);

  const filtered = rows.filter((r) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return `${r.titulo ?? ''} ${r.descripcion ?? ''} ${r.tipo_nombre ?? ''}`.toLowerCase().includes(s);
  });

  async function cerrarIncidencia(inc) {
    setClosing((s) => ({ ...s, [inc.id_incidencia]: true }));
    try {
      await client.patch(`/api/incidencias/${inc.id_incidencia}/estado`, { estado: 'cerrada' });
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    } finally {
      setClosing((s) => ({ ...s, [inc.id_incidencia]: false }));
    }
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Incidencias</h1>
        <IncidenciaReportButton onReported={load} />
      </div>

      <div className="mb-4 rounded-xl border border-neutral-200 bg-white p-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por tipo, título o descripción…"
          className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
        />
        <select
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Todas</option>
          <option value="abierta">Abiertas</option>
          <option value="cerrada">Cerradas</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Título</th>
              <th className="px-4 py-3">Severidad</th>
              <th className="px-4 py-3">Lote</th>
              <th className="px-4 py-3">Estado</th>
              {canClose && <th className="px-4 py-3">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((i) => (
              <tr key={i.id_incidencia} className="border-t">
                <td className="px-4 py-3">{i.id_incidencia}</td>
                <td className="px-4 py-3">{i.fecha_reporte?.slice(0, 10) ?? '—'}</td>
                <td className="px-4 py-3">{i.tipo_nombre ?? '—'}</td>
                <td className="px-4 py-3">{i.titulo ?? '—'}</td>
                <td className="px-4 py-3 capitalize">{i.severidad ?? '—'}</td>
                <td className="px-4 py-3">{i.id_lote ?? '—'}</td>
                <td className="px-4 py-3">{i.estado ?? '—'}</td>

                {canClose && (
                  <td className="px-4 py-3">
                    {i.estado !== 'cerrada' ? (
                      <button
                        onClick={() => cerrarIncidencia(i)}
                        disabled={!!closing[i.id_incidencia]}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {closing[i.id_incidencia] ? 'Cerrando…' : 'Cerrar'}
                      </button>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {!filtered.length && !loading && (
              <tr>
                <td colSpan={canClose ? 8 : 7} className="px-4 py-10 text-center text-neutral-500">
                  Sin resultados
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {err && <div className="mt-3 text-rose-700 bg-rose-50 rounded-lg px-3 py-2 text-sm">{err}</div>}
    </div>
  );
}
