// frontend/src/pages/MovimientosPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../auth/AuthContext';

const fmtMoney = (n) =>
  (Number(n) || 0).toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
const fmtNum = (n) => (Number(n) || 0).toLocaleString('es-PE');

export default function MovimientosPage() {
  const { hasRole } = useAuth();
  const canMove = hasRole('ADMIN') || hasRole('ENCARGADO') || hasRole('ADMINISTRATIVO');

  const [meta, setMeta] = useState({ tipos: [], insumos: [], lotes: [], siembras: [] });
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  // filtros UI
  const [q, setQ] = useState('');
  const [fInsumo, setFInsumo] = useState('');
  const [fTipo, setFTipo] = useState('');

  // modal crear
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState(null);
  const [form, setForm] = useState({
    id_insumo: '',
    id_tipo_movimiento: '',
    cantidad: '',
    costo_unitario: '',
    id_lote: '',
    id_siembra: '',
    nota: '',
  });

  const load = async () => {
    const [m, r] = await Promise.all([
      client.get('/api/movimientos/__meta'),
      client.get('/api/movimientos', { params: { limit: 30 } }),
    ]);
    setMeta(m.data?.data || { tipos: [], insumos: [], lotes: [], siembras: [] });
    setRecent(r.data?.data || []);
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

  // ---- helpers para UI ----
  const isEntrada = (nombreTipo) => {
    const n = (nombreTipo || '').toLowerCase();
    // ajusta si tus nombres son distintos (Entrada/Ingreso vs Salida/Egreso)
    return n.includes('entrada') || n.includes('ingreso') || n.includes('compra');
  };

  const filtered = useMemo(() => {
    const S = q.trim().toLowerCase();
    return recent.filter((r) => {
      if (fInsumo && String(r.id_insumo) !== String(fInsumo)) return false;
      if (fTipo && String(r.id_tipo_movimiento) !== String(fTipo)) return false;
      if (!S) return true;
      const hay = `${r.insumo ?? ''} ${r.tipo ?? ''} ${r.usuario ?? ''} ${r.nota ?? ''}`.toLowerCase();
      return hay.includes(S);
    });
  }, [recent, q, fInsumo, fTipo]);

  // KPIs sobre la lista cargada
  const kpis = useMemo(() => {
    const count = recent.length;
    let entradas = 0;
    let salidas = 0;
    let gasto = 0;
    for (const m of recent) {
      const qty = Number(m.cantidad) || 0;
      const costo = Number(m.costo_unitario) || 0;
      if (isEntrada(m.tipo)) entradas += qty;
      else salidas += qty;
      // Gastos: heurística — si es salida (consumo) multiplicamos costo
      if (!isEntrada(m.tipo)) gasto += qty * costo;
    }
    return {
      count,
      entradas,
      salidas,
      gasto,
    };
  }, [recent]);

  // siembras filtradas por lote en el form
  const siembrasOptions = useMemo(() => {
    const idL = Number(form.id_lote) || null;
    return meta.siembras.filter((s) => !idL || Number(s.id_lote) === idL);
  }, [meta.siembras, form.id_lote]);

  // ---- crear ----
  const crear = async (e) => {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    try {
      if (!form.id_insumo || !form.id_tipo_movimiento || !form.cantidad) {
        throw new Error('Completa los campos obligatorios.');
      }
      const payload = {
        id_insumo: Number(form.id_insumo),
        id_tipo_movimiento: Number(form.id_tipo_movimiento),
        cantidad: Number(form.cantidad),
        costo_unitario: form.costo_unitario !== '' ? Number(form.costo_unitario) : null,
        id_lote: form.id_lote ? Number(form.id_lote) : null,
        id_siembra: form.id_siembra ? Number(form.id_siembra) : null,
        nota: form.nota || null,
      };
      await client.post('/api/movimientos', payload);
      setForm({
        id_insumo: '',
        id_tipo_movimiento: '',
        cantidad: '',
        costo_unitario: '',
        id_lote: '',
        id_siembra: '',
        nota: '',
      });
      setOpen(false);
      await load();
    } catch (e2) {
      setFormErr(e2?.response?.data?.message || e2.message);
    } finally {
      setSaving(false);
    }
  };

  if (err) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <div className="rounded-lg bg-rose-50 text-rose-700 px-4 py-3">Error: {err}</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Movimientos de Inventario</h1>
          <p className="text-gray-500 text-sm">Entradas, salidas y consumos recientes.</p>
        </div>
        {canMove && (
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center rounded-md bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            + Registrar movimiento
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi label="Movimientos (últimos)" value={kpis.count} />
        <Kpi label="Entradas" value={fmtNum(kpis.entradas)} tone="emerald" />
        <Kpi label="Salidas" value={fmtNum(kpis.salidas)} tone="rose" />
        <Kpi label="Gasto estimado" value={fmtMoney(kpis.gasto)} tone="amber" />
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
              placeholder="Buscar por insumo, tipo, usuario o nota…"
              className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
            />
          </div>

          <select
            value={fInsumo}
            onChange={(e) => setFInsumo(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Todos los insumos</option>
            {meta.insumos.map((i) => (
              <option key={i.id_insumo} value={i.id_insumo}>
                {i.nombre}
              </option>
            ))}
          </select>

          <select
            value={fTipo}
            onChange={(e) => setFTipo(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Todos los tipos</option>
            {meta.tipos.map((t) => (
              <option key={t.id_tipo_movimiento} value={t.id_tipo_movimiento}>
                {t.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3">Insumo</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Cantidad</th>
              <th className="px-4 py-3">Costo unit.</th>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Nota</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows />
            ) : (
              filtered.map((m) => {
                const entrada = isEntrada(m.tipo);
                return (
                  <tr key={m.id_movimiento_insumo} className="border-t">
                    <td className="px-4 py-3">{m.id_movimiento_insumo}</td>
                    <td className="px-4 py-3">
                      {m.fecha ? m.fecha.replace('T', ' ').slice(0, 19) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{m.insumo}</div>
                      {m.unidad || m.simbolo ? (
                        <div className="text-xs text-gray-500">
                          {m.unidad} {m.simbolo ? `(${m.simbolo})` : ''}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          entrada ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {m.tipo}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                        {fmtNum(m.cantidad)}
                      </span>
                    </td>
                    <td className="px-4 py-3">{m.costo_unitario != null ? fmtMoney(m.costo_unitario) : '—'}</td>
                    <td className="px-4 py-3">{m.usuario || '—'}</td>
                    <td className="px-4 py-3">{m.nota ?? '—'}</td>
                  </tr>
                );
              })
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-gray-500">
                  No hay movimientos que coincidan con tu búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!canMove && (
        <p className="mt-3 text-sm text-gray-600">
          Solo lectura. Contacta a un administrador para registrar movimientos.
        </p>
      )}

      {/* Modal crear */}
      {open && canMove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Registrar movimiento</h3>
              <button className="text-gray-500 hover:text-gray-700" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>

            {formErr && (
              <div className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{formErr}</div>
            )}

            <form onSubmit={crear} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs text-gray-500">Insumo *</label>
                <select
                  required
                  value={form.id_insumo}
                  onChange={(e) => setForm((f) => ({ ...f, id_insumo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Selecciona</option>
                  {meta.insumos.map((i) => (
                    <option key={i.id_insumo} value={i.id_insumo}>
                      {i.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-500">Tipo *</label>
                <select
                  required
                  value={form.id_tipo_movimiento}
                  onChange={(e) => setForm((f) => ({ ...f, id_tipo_movimiento: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Selecciona</option>
                  {meta.tipos.map((t) => (
                    <option key={t.id_tipo_movimiento} value={t.id_tipo_movimiento}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-500">Cantidad *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={form.cantidad}
                  onChange={(e) => setForm((f) => ({ ...f, cantidad: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Ej: 10"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500">Costo unitario</label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.costo_unitario}
                  onChange={(e) => setForm((f) => ({ ...f, costo_unitario: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Ej: 2.50"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500">Lote (opcional)</label>
                <select
                  value={form.id_lote}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, id_lote: e.target.value, id_siembra: '' }))
                  }
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Ninguno</option>
                  {meta.lotes.map((l) => (
                    <option key={l.id_lote} value={l.id_lote}>
                      {l.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-500">Siembra (opcional)</label>
                <select
                  value={form.id_siembra}
                  onChange={(e) => setForm((f) => ({ ...f, id_siembra: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Ninguna</option>
                  {siembrasOptions.map((s) => (
                    <option key={s.id_siembra} value={s.id_siembra}>
                      #{s.id_siembra} · {s.cultivo}
                      {s.fecha_siembra ? ` · ${s.fecha_siembra}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs text-gray-500">Nota</label>
                <input
                  value={form.nota}
                  onChange={(e) => setForm((f) => ({ ...f, nota: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Detalle opcional"
                />
              </div>

              <div className="md:col-span-3 flex justify-end gap-2 pt-2">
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
                  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {saving ? 'Registrando…' : 'Registrar movimiento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- UI helpers ---------- */
function Kpi({ label, value, tone = 'gray' }) {
  const tones = {
    gray: 'bg-gray-100 text-gray-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    rose: 'bg-rose-100 text-rose-700',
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
          <td className="px-4 py-3"><div className="h-3 w-24 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-44 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-5 w-20 bg-gray-200 rounded-full" /></td>
          <td className="px-4 py-3"><div className="h-3 w-14 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-16 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-28 bg-gray-200 rounded" /></td>
          <td className="px-4 py-3"><div className="h-3 w-40 bg-gray-200 rounded" /></td>
        </tr>
      ))}
    </>
  );
}
