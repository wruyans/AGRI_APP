// frontend/src/pages/LotesSeguimientoPage.jsx
import React, { useEffect, useMemo, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Link } from 'react-router-dom';

const fmtMoney = (n) =>
  (Number(n) || 0).toLocaleString('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });

export default function LotesSeguimientoPage() {
  const { hasRole } = useAuth();
  const canView =
    hasRole('ADMIN') || hasRole('ENCARGADO') || hasRole('OPERARIO') || hasRole('ADMINISTRATIVO');
  const canReport =
    hasRole('ADMIN') || hasRole('ENCARGADO') || hasRole('OPERARIO');

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // UI filtros
  const [q, setQ] = useState('');
  const [onlyActives, setOnlyActives] = useState(false);

  // Reporte de incidencia (modal)
  const [showReport, setShowReport] = useState(false);
  const [reportTarget, setReportTarget] = useState(null); // lote seleccionado (fila)
  const [reportSaving, setReportSaving] = useState(false);
  const [reportForm, setReportForm] = useState({ tipo: '', severidad: 'Media', descripcion: '' });

  // -------- data load --------
  const load = async () => {
    const r = await client.get('/api/lotes/seguimiento');
    setRows(r.data?.data || []);
  };

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch (e) {
        setError(e?.response?.data?.message || e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // -------- derived: filtros + KPIs --------
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyActives && !r.id_siembra) return false;
      if (!s) return true;
      const hay =
        `${r.nombre ?? ''} ${r.ubicacion ?? ''} ${r.cultivo ?? ''} ${r.variedad ?? ''}`.toLowerCase();
      return hay.includes(s);
    });
  }, [rows, q, onlyActives]);

  const kpis = useMemo(() => {
    const total = rows.length;
    const conSiembra = rows.filter((r) => !!r.id_siembra).length;
    const tareasAbiertas = rows.reduce((acc, r) => acc + (r.tareas?.abiertas || 0), 0);
    const incidencias = rows.reduce((acc, r) => acc + (Number(r.incidencias) || 0), 0);
    const costo = rows.reduce((acc, r) => acc + (Number(r.consumos?.costo_total) || 0), 0);
    return { total, conSiembra, tareasAbiertas, incidencias, costo };
  }, [rows]);

  const openReport = (row) => {
    setReportTarget(row);
    setReportForm({ tipo: '', severidad: 'Media', descripcion: '' });
    setShowReport(true);
  };

  const submitReport = async (e) => {
    e?.preventDefault?.();
    if (!reportTarget) return;
    if (!reportForm.tipo || !reportForm.descripcion) {
      alert('Completa al menos Tipo y Descripción.');
      return;
    }
    setReportSaving(true);
    try {
      // Envia con campos estándar. Si tu backend ignora alguno, no rompe.
      await client.post('/api/incidencias', {
        id_lote: reportTarget.id_lote,
        id_siembra: reportTarget.id_siembra || null,
        tipo: reportForm.tipo,
        severidad: reportForm.severidad || null,
        descripcion: reportForm.descripcion,
        origen: 'lote' // opcional, útil para rastrear
      });
      setShowReport(false);
      await load();
      alert('Incidencia registrada.');
    } catch (e2) {
      alert(e2?.response?.data?.message || e2.message);
    } finally {
      setReportSaving(false);
    }
  };

  if (!canView) return <div className="p-6">No autorizado</div>;
  if (error) return <div className="p-6 text-red-600">Error: {error}</div>;

  return (
    <div className="max-w-7xl mx-auto p-4 lg:p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Seguimiento de lotes</h1>
        <p className="text-gray-500 mt-1">Progreso, tareas, incidencias y consumos por lote.</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <KpiCard label="Lotes totales" value={kpis.total} icon="leaf" />
        <KpiCard label="Con siembra activa" value={kpis.conSiembra} icon="seed" tone="emerald" />
        <KpiCard label="Tareas abiertas" value={kpis.tareasAbiertas} icon="tasks" tone="amber" />
        <KpiCard label="Incidencias" value={kpis.incidencias} icon="alert" tone="rose" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 mb-6">
        <KpiWide label="Costo acumulado de insumos" value={fmtMoney(kpis.costo)} />
      </div>

      {/* Filtros */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm mb-4">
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
              placeholder="Buscar por lote, ubicación o cultivo…"
              className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
              checked={onlyActives}
              onChange={(e) => setOnlyActives(e.target.checked)}
            />
            Solo con siembra activa
          </label>
        </div>
      </div>

      {/* Lista / skeleton */}
      {loading ? (
        <SkeletonList />
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <LoteCard
              key={r.id_lote}
              r={r}
              canReport={canReport}
              onReport={() => openReport(r)}
            />
          ))}
          {!filtered.length && (
            <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
              No hay lotes que coincidan con tu búsqueda.
            </div>
          )}
        </div>
      )}

      {/* Modal: Reportar incidencia */}
      {showReport && reportTarget && (
        <IncidenciaModal
          open={showReport}
          onClose={() => setShowReport(false)}
          saving={reportSaving}
          form={reportForm}
          setForm={setReportForm}
          lote={reportTarget}
          onSubmit={submitReport}
        />
      )}
    </div>
  );
}

/* ---------- components ---------- */

function KpiCard({ label, value, icon = 'leaf', tone = 'gray' }) {
  const tones = {
    gray: 'bg-gray-100 text-gray-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    rose: 'bg-rose-100 text-rose-700',
  };
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm flex items-center gap-3">
      <div className={`h-10 w-10 rounded-lg ${tones[tone]} grid place-items-center`}>
        <Icon name={icon} />
      </div>
      <div>
        <div className="text-xs text-gray-500">{label}</div>
        <div className="text-xl font-semibold text-gray-900">{value}</div>
      </div>
    </div>
  );
}

function KpiWide({ label, value }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm flex items-center justify-between lg:col-span-3">
      <div className="text-sm text-gray-600">{label}</div>
      <div className="text-lg font-semibold text-gray-900">{value}</div>
    </div>
  );
}

function LoteCard({ r, canReport, onReport }) {
  const progreso = Number(r.progreso || 0);
  const barColor =
    progreso >= 100 ? 'bg-emerald-600' : progreso >= 50 ? 'bg-blue-600' : 'bg-sky-500';

  const incid = Number(r.incidencias || 0);

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Col 1: Lote */}
        <div className="lg:col-span-3">
          <div className="text-base font-semibold text-gray-900 flex items-center gap-2">
            {r.nombre}
            {incid > 0 && (
              <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">
                {incid} inc.
              </span>
            )}
          </div>
          <div className="text-sm text-gray-500">
            {r.ubicacion || '—'}
            {r.area_m2 != null && (
              <>
                {' '}
                · <span className="tabular-nums">{r.area_m2} m²</span>
              </>
            )}
          </div>
        </div>

        {/* Col 2: Siembra */}
        <div className="lg:col-span-3">
          {r.id_siembra ? (
            <>
              <div className="text-sm text-gray-900">
                {r.cultivo}
                {r.variedad ? ` · ${r.variedad}` : ''}
              </div>
              <div className="text-xs text-gray-500">
                {r.fecha_siembra} → {r.fecha_estimada_cosecha || '—'}
              </div>
            </>
          ) : (
            <span className="text-sm italic text-gray-400">Sin siembra activa</span>
          )}
        </div>

        {/* Col 3: Progreso */}
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span>Progreso</span>
            <span className="tabular-nums">{progreso}%</span>
          </div>
          <div className="h-3 w-full rounded-full bg-gray-100 overflow-hidden">
            <div
              className={`h-full ${barColor} transition-all`}
              style={{ width: `${Math.min(Math.max(progreso, 0), 100)}%` }}
            />
          </div>
        </div>

        {/* Col 4: KPIs mini + acción */}
        <div className="lg:col-span-3 flex flex-col items-start lg:items-end gap-2">
          {/* Tareas */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="amber">Abiertas: {r.tareas?.abiertas ?? 0}</Badge>
            <Badge tone="sky">En prog.: {r.tareas?.en_progreso ?? 0}</Badge>
            <Badge tone="emerald">Comp.: {r.tareas?.completadas ?? 0}</Badge>
          </div>
          {/* Incidencias + Consumos */}
          <div className="text-xs text-gray-600">
            Incidencias: <b className="tabular-nums">{Number(r.incidencias) || 0}</b> · Consumos:{' '}
            <b className="tabular-nums">{r.consumos?.cantidad ?? 0}</b> · Costo:{' '}
            <b>{fmtMoney(r.consumos?.costo_total)}</b>
          </div>

          <div className="mt-1 flex gap-2">
            <Link
              to={`/lotes/${r.id_lote}/historial`}
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              Ver historial
            </Link>
            {canReport && (
              <button
                onClick={onReport}
                className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700"
                title="Reportar incidencia en este lote"
              >
                Reportar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Badge({ children, tone = 'gray' }) {
  const tones = {
    gray: 'bg-gray-100 text-gray-700',
    sky: 'bg-sky-100 text-sky-700',
    amber: 'bg-amber-100 text-amber-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    rose: 'bg-rose-100 text-rose-700',
  };
  return <span className={`px-2.5 py-1 rounded-full text-xs ${tones[tone]}`}>{children}</span>;
}

function Icon({ name }) {
  if (name === 'seed') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path d="M4 10c0-4 4-8 8-8 0 4-4 8-8 8zm0 0a6 6 0 0012 0c-3.314 0-6 2.686-6 6a6 6 0 01-6-6z" />
      </svg>
    );
  }
  if (name === 'tasks') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path d="M4 6h9a1 1 0 100-2H4a1 1 0 000 2zm0 5h12a1 1 0 100-2H4a1 1 0 000 2zm0 5h7a1 1 0 100-2H4a1 1 0 000 2z" />
      </svg>
    );
  }
  if (name === 'alert') {
    return (
      <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path d="M8.257 3.099c.765-1.36 2.72-1.36 3.485 0l6.518 11.6c.75 1.333-.22 3-1.742 3H3.48c-1.522 0-2.492-1.667-1.742-3l6.518-11.6zM11 14a1 1 0 10-2 0 1 1 0 002 0zm-1-2a1 1 0 01-1-1V7a1 1 0 112 0v4a1 1 0 01-1 1z" />
      </svg>
    );
  }
  // default leaf
  return (
    <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
      <path d="M5 13a7 7 0 007 7c3.866 0 7-3.134 7-7V4a1 1 0 00-1-1h-9A7 7 0 005 13z" />
    </svg>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm animate-pulse"
        >
          <div className="h-4 w-40 bg-gray-200 rounded mb-2" />
          <div className="h-3 w-full bg-gray-100 rounded" />
        </div>
      ))}
    </div>
  );
}

/* ---------- Modal ---------- */
function IncidenciaModal({ open, onClose, saving, form, setForm, lote, onSubmit }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b px-5 py-3">
          <h3 className="text-base font-semibold text-gray-900">
            Reportar incidencia · Lote {lote?.nombre}
          </h3>
          <p className="text-xs text-gray-500">
            {lote?.ubicacion || '—'} {lote?.id_siembra ? `· Siembra #${lote.id_siembra}` : '· Sin siembra activa'}
          </p>
        </div>

        <form onSubmit={onSubmit} className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600">Tipo *</label>
            <select
              required
              value={form.tipo}
              onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">-- Selecciona --</option>
              <option>Plagas</option>
              <option>Fallo de riego</option>
              <option>Escasez de insumos</option>
              <option>Clima</option>
              <option>Seguridad</option>
              <option>Otro</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600">Severidad</label>
            <select
              value={form.severidad}
              onChange={(e) => setForm((f) => ({ ...f, severidad: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option>Baja</option>
              <option>Media</option>
              <option>Alta</option>
              <option>Crítica</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600">Descripción *</label>
            <textarea
              required
              rows={4}
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="Describe lo sucedido, ubicación exacta, fotos referenciales (si aplica), etc."
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {saving ? 'Guardando…' : 'Enviar reporte'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
