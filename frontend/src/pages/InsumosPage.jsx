// frontend/src/pages/InsumosPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../auth/AuthContext';

const fmtMoney = (n) =>
  (Number(n) || 0).toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
const fmtNum = (n) => (Number(n) || 0).toLocaleString('es-PE');

export default function InsumosPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('ADMIN') || hasRole('ENCARGADO') || hasRole('ADMINISTRATIVO');
  const canToggle = hasRole('ADMIN') || hasRole('ENCARGADO');

  const [meta, setMeta] = useState({ categorias: [], unidades: [] });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  // UI: filtros/consulta
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [estado, setEstado] = useState('activos'); // 'todos' | 'activos' | 'inactivos'

  // Modal crear
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState(null);
  const [form, setForm] = useState({
    id_categoria_insumo: '',
    id_unidad_medida: '',
    nombre: '',
    descripcion: '',
    stock_minimo: '',
    costo_promedio: '',
  });

  const load = async () => {
    const [m, r] = await Promise.all([
      client.get('/api/insumos/__meta'),
      client.get('/api/insumos'),
    ]);
    setMeta(m.data?.data || { categorias: [], unidades: [] });
    setRows(r.data?.data || []);
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        await load();
      } catch (e) {
        setErr(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // filtros
  const filtered = useMemo(() => {
    const S = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (estado === 'activos' && !r.activo) return false;
      if (estado === 'inactivos' && r.activo) return false;
      if (cat && String(r.id_categoria_insumo) !== String(cat)) return false;

      if (!S) return true;
      const hay = `${r.nombre ?? ''} ${r.categoria ?? ''} ${r.unidad ?? ''} ${r.descripcion ?? ''}`.toLowerCase();
      return hay.includes(S);
    });
  }, [rows, q, cat, estado]);

  // KPIs
  const kpis = useMemo(() => {
    const total = rows.length;
    const activos = rows.filter((x) => !!x.activo).length;
    const bajos = rows.filter((x) => Number(x.stock_actual) <= Number(x.stock_minimo || 0)).length;
    const valor = rows.reduce(
      (acc, x) => acc + (Number(x.stock_actual) || 0) * (Number(x.costo_promedio) || 0),
      0
    );
    return { total, activos, bajos, valor };
  }, [rows]);

  const crear = async (e) => {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    try {
      await client.post('/api/insumos', {
        id_categoria_insumo: Number(form.id_categoria_insumo),
        id_unidad_medida: Number(form.id_unidad_medida),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion?.trim() || '',
        stock_minimo: form.stock_minimo ? Number(form.stock_minimo) : 0,
        costo_promedio: form.costo_promedio ? Number(form.costo_promedio) : 0,
      });
      setForm({
        id_categoria_insumo: '',
        id_unidad_medida: '',
        nombre: '',
        descripcion: '',
        stock_minimo: '',
        costo_promedio: '',
      });
      setOpen(false);
      await load();
    } catch (e2) {
      setFormErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (i) => {
    if (!canToggle) return;
    const ok = window.confirm(
      `${i.activo ? 'Deshabilitar' : 'Habilitar'} el insumo “${i.nombre}”?`
    );
    if (!ok) return;
    if (i.activo) await client.post(`/api/insumos/${i.id_insumo}/disable`);
    else await client.post(`/api/insumos/${i.id_insumo}/enable`);
    await load();
  };

  if (err) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <div className="rounded-lg bg-rose-50 text-rose-700 px-4 py-3">
          Error: {err}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Insumos</h1>
          <p className="text-gray-500 text-sm">Catálogo, estado de stock y costos.</p>
        </div>
        {canEdit && (
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            + Nuevo insumo
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi label="Total de insumos" value={kpis.total} />
        <Kpi label="Activos" value={kpis.activos} tone="emerald" />
        <Kpi label="Stock bajo" value={kpis.bajos} tone="amber" />
        <Kpi label="Valor estimado" value={fmtMoney(kpis.valor)} tone="sky" />
      </div>

      {/* Filtros */}
      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute inset-y-0 left-3 inline-flex items-center text-gray-400">
              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M12.9 14.32a8 8 0 111.414-1.414l3.387 3.387a1 1 0 01-1.414 1.414l-3.387-3.387zM8 14a6 6 0 100-12 6 6 0 000 12z"
                  clipRule="evenodd"
                />
              </svg>
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por nombre, categoría o descripción…"
              className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>

          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Todas las categorías</option>
            {meta.categorias.map((c) => (
              <option key={c.id_categoria_insumo} value={c.id_categoria_insumo}>
                {c.nombre}
              </option>
            ))}
          </select>

          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          >
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
            <option value="todos">Todos</option>
          </select>
        </div>
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Insumo</th>
              <th className="px-4 py-3">Categoría</th>
              <th className="px-4 py-3">Unidad</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Mín.</th>
              <th className="px-4 py-3">Costo prom.</th>
              <th className="px-4 py-3">Estado</th>
              {canToggle && <th className="px-4 py-3 text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows />
            ) : (
              filtered.map((i) => {
                const low = Number(i.stock_actual) <= Number(i.stock_minimo || 0);
                return (
                  <tr key={i.id_insumo} className="border-t">
                    <td className="px-4 py-3">{i.id_insumo}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{i.nombre}</div>
                      {i.descripcion ? (
                        <div className="text-xs text-gray-500 line-clamp-1">{i.descripcion}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">{i.categoria || '—'}</td>
                    <td className="px-4 py-3">
                      {i.unidad} {i.simbolo ? `(${i.simbolo})` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          low
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {fmtNum(i.stock_actual)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{fmtNum(i.stock_minimo)}</td>
                    <td className="px-4 py-3">{fmtMoney(i.costo_promedio)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          i.activo ? 'bg-sky-100 text-sky-700' : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        {i.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    {canToggle && (
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => toggle(i)}
                          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
                        >
                          {i.activo ? 'Deshabilitar' : 'Habilitar'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={canToggle ? 9 : 8} className="px-4 py-10 text-center text-gray-500">
                  No hay insumos que coincidan con tu búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal crear */}
      {open && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-2xl rounded-xl bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Nuevo insumo</h3>
              <button className="text-gray-500 hover:text-gray-700" onClick={() => setOpen(false)}>✕</button>
            </div>

            {formErr && (
              <div className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {formErr}
              </div>
            )}

            <form onSubmit={crear} className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500">Categoría *</label>
                <select
                  required
                  value={form.id_categoria_insumo}
                  onChange={(e) => setForm((f) => ({ ...f, id_categoria_insumo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Selecciona</option>
                  {meta.categorias.map((c) => (
                    <option key={c.id_categoria_insumo} value={c.id_categoria_insumo}>{c.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-500">Unidad *</label>
                <select
                  required
                  value={form.id_unidad_medida}
                  onChange={(e) => setForm((f) => ({ ...f, id_unidad_medida: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Selecciona</option>
                  {meta.unidades.map((u) => (
                    <option key={u.id_unidad_medida} value={u.id_unidad_medida}>
                      {u.nombre} {u.simbolo ? `(${u.simbolo})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-gray-500">Nombre *</label>
                <input
                  required
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Ej: Urea granulado"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-gray-500">Descripción</label>
                <input
                  value={form.descripcion}
                  onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Detalle opcional"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500">Stock mínimo</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.stock_minimo}
                  onChange={(e) => setForm((f) => ({ ...f, stock_minimo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500">Costo promedio</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.costo_promedio}
                  onChange={(e) => setForm((f) => ({ ...f, costo_promedio: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? 'Guardando…' : 'Agregar insumo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* --------- UI helpers --------- */
function Kpi({ label, value, tone = 'gray' }) {
  const tones = {
    gray: 'bg-gray-100 text-gray-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    sky: 'bg-sky-100 text-sky-700',
  };
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm flex items-center justify-between">
      <div className="text-sm text-gray-600">{label}</div>
      <div className={`px-2.5 py-1 rounded-full text-sm font-semibold ${tones[tone]}`}>{value}</div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <>
      {[...Array(6)].map((_, i) => (
        <tr key={i} className="border-t animate-pulse">
          <td className="px-4 py-3"><div className="h-3 w-10 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-48 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-28 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-24 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-5 w-14 bg-gray-200 rounded-full" /></td>
          <td className="px-4 py-3"><div className="h-3 w-10 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-16 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-16 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3 text-right"><div className="inline-block h-8 w-24 bg-gray-200 rounded" /></td>
        </tr>
      ))}
    </>
  );
}
