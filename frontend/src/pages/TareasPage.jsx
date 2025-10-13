// frontend/src/pages/TareasPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import client from "../api/client";
import { useAuth } from "../auth/AuthContext";
// ⬇️ Import del botón de reporte de incidencias
import IncidenciaReportButton from "../components/incidencias/IncidenciaReportButton";

function estadoBadgeClass(nombre) {
  if (!nombre) return "bg-neutral-500";
  const n = String(nombre).toLowerCase();
  if (n.includes("complet")) return "bg-emerald-600";
  if (n.includes("progreso")) return "bg-sky-600";
  return "bg-neutral-500";
}

// Helpers defensivos: intentan leer el responsable con distintos nombres de campo.
function pickFirst(...vals) {
  return vals.find((v) => v !== undefined && v !== null && v !== "");
}
function getResponsibleId(t) {
  return (
    t.id_usuario_asignado ??
    t.id_asignado ??
    t.id_operario_asignado ??
    null
  );
}
function getResponsibleName(t, operarios) {
  const id = getResponsibleId(t);
  if (id) {
    const o = operarios.find((x) => x.id_usuario === Number(id));
    if (o) return o.nombre;
  }
  return (
    pickFirst(t.asignado_nombre, t.operario, t.asignado, t.responsable) || null
  );
}

export default function TareasPage() {
  const { hasRole } = useAuth();

  const [meta, setMeta] = useState({
    tipos: [],
    estados: [],
    operarios: [],
    lotes: [],
    siembras: [],
  });
  const [tareas, setTareas] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const canCreate = hasRole("ADMIN") || hasRole("ENCARGADO");
  const canAssign = hasRole("ADMIN") || hasRole("ENCARGADO");

  const isOperarioOnly =
    hasRole("OPERARIO") &&
    !hasRole("ADMIN") &&
    !hasRole("ENCARGADO") &&
    !hasRole("ADMINISTRATIVO");

  // ---- filtros ----
  const [filters, setFilters] = useState({
    mine: isOperarioOnly,
    id_lote: "",
    id_siembra: "",
  });

  useEffect(() => {
    if (isOperarioOnly) setFilters((f) => ({ ...f, mine: true }));
  }, [isOperarioOnly]);

  const siembrasOptions = useMemo(() => {
    const idL = Number(filters.id_lote) || null;
    return meta.siembras.filter((s) => !idL || s.id_lote === idL);
  }, [meta.siembras, filters.id_lote]);

  const idEstadoEnProgreso = useMemo(
    () => meta.estados.find((e) => e.nombre === "En progreso")?.id_estado_tarea,
    [meta.estados]
  );
  const idEstadoCompletada = useMemo(
    () => meta.estados.find((e) => e.nombre === "Completada")?.id_estado_tarea,
    [meta.estados]
  );

  const loadMeta = async () => {
    const r = await client.get("/api/tareas/__meta");
    setMeta(
      r.data?.data || {
        tipos: [],
        estados: [],
        operarios: [],
        lotes: [],
        siembras: [],
      }
    );
  };

  const loadTasks = async () => {
    const params = {};
    if (isOperarioOnly || filters.mine) params.mine = 1;
    if (filters.id_lote) params.id_lote = filters.id_lote;
    if (filters.id_siembra) params.id_siembra = filters.id_siembra;
    const t = await client.get("/api/tareas", { params });
    setTareas(t.data?.data || []);
  };

  useEffect(() => {
    (async () => {
      try {
        await loadMeta();
        await loadTasks();
      } catch (e) {
        setError(e?.response?.data?.message || e.message);
      }
    })();
  }, []);

  useEffect(() => {
    loadTasks().catch(() => {});
  }, [filters, isOperarioOnly]);

  // ---- creación ----
  const [form, setForm] = useState({
    titulo: "",
    descripcion: "",
    id_tipo_tarea: "",
    fecha_programada: "",
    id_lote: "",
    id_siembra: "",
  });

  const crear = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await client.post("/api/tareas", {
        titulo: form.titulo,
        descripcion: form.descripcion,
        id_tipo_tarea: Number(form.id_tipo_tarea),
        fecha_programada: form.fecha_programada || null,
        id_lote: form.id_lote ? Number(form.id_lote) : null,
        id_siembra: form.id_siembra ? Number(form.id_siembra) : null,
      });
      setForm({
        titulo: "",
        descripcion: "",
        id_tipo_tarea: "",
        fecha_programada: "",
        id_lote: "",
        id_siembra: "",
      });
      await loadTasks();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  };

  // ---- asignación (y reasignación) ----
  const [asig, setAsig] = useState({}); // { [id_tarea]: id_usuario }
  const asignar = async (t) => {
    const fallbackId = getResponsibleId(t) || "";
    const id_usuario = asig[t.id_tarea] ?? (fallbackId || "");
    if (!id_usuario) return alert("Selecciona un operario para asignar.");
    await client.post(`/api/tareas/${t.id_tarea}/asignar`, { id_usuario });
    await loadTasks();
  };

  // ---- cambiar estado ----
  const marcarEnProgreso = async (t) => {
    if (!idEstadoEnProgreso)
      return alert('No existe estado "En progreso" en el catálogo');
    await client.patch(`/api/tareas/${t.id_tarea}/estado`, {
      id_estado_tarea: idEstadoEnProgreso,
    });
    await loadTasks();
  };
  const marcarCompletada = async (t) => {
    if (!idEstadoCompletada)
      return alert('No existe estado "Completada" en el catálogo');
    await client.patch(`/api/tareas/${t.id_tarea}/estado`, {
      id_estado_tarea: idEstadoCompletada,
    });
    await loadTasks();
  };

  if (error) return <div className="text-red-600">Error: {error}</div>;

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Encabezado */}
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Tareas</h1>
      </div>

      {/* Filtros */}
      <div className="mb-6 rounded-xl border border-neutral-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
          {!isOperarioOnly && (
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-neutral-300 text-sky-600"
                checked={!!filters.mine}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, mine: e.target.checked }))
                }
              />
              Solo mis tareas
            </label>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Lote
            </label>
            <select
              value={filters.id_lote}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  id_lote: e.target.value,
                  id_siembra: "",
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">-- Todos --</option>
              {meta.lotes.map((l) => (
                <option key={l.id_lote} value={l.id_lote}>
                  {l.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Siembra
            </label>
            <select
              value={filters.id_siembra}
              onChange={(e) =>
                setFilters((f) => ({ ...f, id_siembra: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">-- Todas --</option>
              {siembrasOptions.map((s) => (
                <option key={s.id_siembra} value={s.id_siembra}>
                  #{s.id_siembra} · {s.cultivo}
                  {s.fecha_siembra ? ` · ${s.fecha_siembra}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Crear tarea */}
      {canCreate && (
        <form
          onSubmit={crear}
          className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-neutral-200 bg-white p-4 md:grid-cols-2"
        >
          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Título *
            </label>
            <input
              required
              value={form.titulo}
              onChange={(e) =>
                setForm((s) => ({ ...s, titulo: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Tipo *
            </label>
            <select
              required
              value={form.id_tipo_tarea}
              onChange={(e) =>
                setForm((s) => ({ ...s, id_tipo_tarea: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">-- Seleccionar --</option>
              {meta.tipos.map((t) => (
                <option key={t.id_tipo_tarea} value={t.id_tipo_tarea}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-500">
              Descripción
            </label>
            <textarea
              value={form.descripcion}
              onChange={(e) =>
                setForm((s) => ({ ...s, descripcion: e.target.value }))
              }
              rows={3}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Fecha programada
            </label>
            <input
              type="date"
              value={form.fecha_programada}
              onChange={(e) =>
                setForm((s) => ({ ...s, fecha_programada: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Lote (opcional)
            </label>
            <select
              value={form.id_lote}
              onChange={(e) =>
                setForm((s) => ({
                  ...s,
                  id_lote: e.target.value,
                  id_siembra: "",
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">-- Ninguno --</option>
              {meta.lotes.map((l) => (
                <option key={l.id_lote} value={l.id_lote}>
                  {l.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Siembra (opcional)
            </label>
            <select
              value={form.id_siembra}
              onChange={(e) =>
                setForm((s) => ({ ...s, id_siembra: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">-- Ninguna --</option>
              {siembrasOptions.map((s) => (
                <option key={s.id_siembra} value={s.id_siembra}>
                  #{s.id_siembra} · {s.cultivo}
                  {s.fecha_siembra ? ` · ${s.fecha_siembra}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? "Guardando…" : "Crear tarea"}
            </button>
          </div>
        </form>
      )}

      {/* Tabla */}
      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Título</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Fecha prog.</th>
              <th className="px-4 py-3">Lote</th>
              <th className="px-4 py-3">Responsable</th>
              <th className="px-4 py-3">Asignar / Acciones</th>
            </tr>
          </thead>
          <tbody>
            {tareas.map((t) => {
              const responsableId = getResponsibleId(t);
              const responsable = getResponsibleName(t, meta.operarios);
              return (
                <tr key={t.id_tarea} className="border-t">
                  <td className="px-4 py-3">{t.id_tarea}</td>
                  <td className="px-4 py-3">{t.titulo}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full bg-neutral-200 px-2.5 py-0.5 text-xs font-medium text-neutral-700">
                      {t.tipo}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white ${estadoBadgeClass(
                        t.estado
                      )}`}
                    >
                      {t.estado}
                    </span>
                  </td>
                  <td className="px-4 py-3">{t.fecha_programada || "—"}</td>
                  <td className="px-4 py-3">{t.lote || "—"}</td>

                  {/* Responsable */}
                  <td className="px-4 py-3">
                    {responsable ? (
                      <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-sky-200">
                        {responsable}
                      </span>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap space-x-2">
                    {canAssign && (
                      <>
                        <select
                          value={
                            asig[t.id_tarea] ??
                            (responsableId ? Number(responsableId) : "")
                          }
                          onChange={(e) =>
                            setAsig((s) => ({
                              ...s,
                              [t.id_tarea]: Number(e.target.value),
                            }))
                          }
                          className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-sky-500"
                        >
                          <option value="">-- Operario --</option>
                          {meta.operarios.map((o) => (
                            <option key={o.id_usuario} value={o.id_usuario}>
                              {o.nombre}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => asignar(t)}
                          className="rounded-lg border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-50"
                        >
                          {responsable ? "Reasignar" : "Asignar"}
                        </button>
                      </>
                    )}

                    {/* Botón Reportar Incidencia */}
<IncidenciaReportButton
  context={{ id_tarea: t.id_tarea, id_lote: t.id_lote || null }}
  onReported={loadTasks}
/>

                    <button
                      onClick={() => marcarEnProgreso(t)}
                      className="rounded-lg border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-50"
                    >
                      En progreso
                    </button>
                    <button
                      onClick={() => marcarCompletada(t)}
                      className="rounded-lg bg-emerald-50 px-3 py-1 text-sm text-emerald-700 hover:bg-emerald-100"
                    >
                      Completar
                    </button>
                  </td>
                </tr>
              );
            })}
            {!tareas.length && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-neutral-500">
                  No hay tareas para los filtros seleccionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
