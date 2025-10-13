// frontend/src/components/incidencias/IncidenciaReportButton.jsx
import React, { useEffect, useState } from 'react';
import client from '../../api/client';

export default function IncidenciaReportButton({ context = {}, onReported }) {
  const [open, setOpen] = useState(false);
  const [tipos, setTipos] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);

  const [form, setForm] = useState({
    id_tipo_incidencia: '',
    id_lote: context.id_lote || '',
    id_tarea: context.id_tarea || '',
    id_siembra: context.id_siembra || '',
    titulo: '',
    severidad: 'media',
    ubicacion_lote: '',
    descripcion: ''
  });

  // Cargar tipos y lotes (usamos /lotes si existe, si no /lotes/seguimiento)
  useEffect(() => {
    (async () => {
      try {
        const rTipos = await client.get('/api/incidencias/tipos');
        setTipos(rTipos.data?.data || []);
      } catch (_) {}

      try {
        let rows = [];
        try {
          const r1 = await client.get('/api/lotes');
          rows = r1.data?.data || [];
        } catch {
          const r2 = await client.get('/api/lotes/seguimiento');
          rows = (r2.data?.data || []).map(x => ({ id_lote: x.id_lote, nombre: x.nombre }));
        }
        setLotes(rows);
      } catch (_) {}
    })();
  }, []);

  const submit = async (e) => {
    e?.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      // payload acorde a tu tabla real
      const payload = {
        id_tipo_incidencia: Number(form.id_tipo_incidencia),
        id_lote: Number(form.id_lote),
        id_tarea: form.id_tarea ? Number(form.id_tarea) : null,
        id_siembra: form.id_siembra ? Number(form.id_siembra) : null,
        titulo: form.titulo || null,
        descripcion: form.descripcion || null,
        severidad: form.severidad || null,
        ubicacion_lote: form.ubicacion_lote || null
      };
      await client.post('/api/incidencias', payload);
      setOpen(false);
      setForm(f => ({ ...f, titulo: '', descripcion: '' }));
      onReported?.();
    } catch (e) {
      setErr(e?.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-sm text-rose-700 hover:bg-rose-100"
      >
        Reportar incidencia
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Nueva incidencia</h3>
              <button onClick={() => setOpen(false)} className="text-neutral-500 hover:text-neutral-700">✕</button>
            </div>

            {err && <div className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</div>}

            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-500">Tipo *</label>
                  <select
                    required
                    value={form.id_tipo_incidencia}
                    onChange={(e) => setForm(f => ({ ...f, id_tipo_incidencia: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Selecciona --</option>
                    {tipos.map(t => (
                      <option key={t.id_tipo_incidencia} value={t.id_tipo_incidencia}>{t.nombre}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-neutral-500">Severidad</label>
                  <select
                    value={form.severidad}
                    onChange={(e) => setForm(f => ({ ...f, severidad: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="block text-xs text-neutral-500">Lote *</label>
                  <select
                    required
                    value={form.id_lote}
                    onChange={(e) => setForm(f => ({ ...f, id_lote: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Selecciona el lote --</option>
                    {lotes.map(l => (
                      <option key={l.id_lote} value={l.id_lote}>{l.nombre ?? `Lote #${l.id_lote}`}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-neutral-500">Tarea (opcional)</label>
                  <input
                    type="number"
                    value={form.id_tarea || ''}
                    onChange={(e) => setForm(f => ({ ...f, id_tarea: e.target.value || '' }))}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    placeholder="ID de la tarea"
                  />
                </div>

                <div>
                  <label className="block text-xs text-neutral-500">Siembra (opcional)</label>
                  <input
                    type="number"
                    value={form.id_siembra || ''}
                    onChange={(e) => setForm(f => ({ ...f, id_siembra: e.target.value || '' }))}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    placeholder="ID de la siembra"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs text-neutral-500">Ubicación en el lote</label>
                  <input
                    value={form.ubicacion_lote}
                    onChange={(e) => setForm(f => ({ ...f, ubicacion_lote: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    placeholder="Ej: Sector norte, hilera 3"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-neutral-500">Título</label>
                <input
                  value={form.titulo}
                  onChange={(e) => setForm(f => ({ ...f, titulo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  placeholder="Ej: Presencia de pulgones"
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-500">Descripción</label>
                <textarea
                  rows={3}
                  value={form.descripcion}
                  onChange={(e) => setForm(f => ({ ...f, descripcion: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  placeholder="Detalles observados en campo…"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {saving ? 'Enviando…' : 'Reportar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
