// frontend/src/pages/SiembrasPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import client from "../api/client";
import { useAuth } from "../auth/AuthContext";

function addDaysStr(yyyymmdd, days) {
  if (!yyyymmdd) return "";
  const [Y, M, D] = yyyymmdd.split("-").map(Number);
  const d = new Date(Date.UTC(Y, (M || 1) - 1, D || 1));
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  const yy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function badgeClass(status) {
  if (status === "completada") return "bg-emerald-600";
  if (status === "en_progreso") return "bg-sky-600";
  return "bg-neutral-500";
}

export default function SiembrasPage() {
  const { hasRole } = useAuth();
  const isOperario = hasRole("OPERARIO");
  const canEdit = hasRole("ADMIN") || hasRole("ENCARGADO");

  const [meta, setMeta] = useState({
    cultivos: [],
    lotesDisponibles: [],
    operarios: [],
    insumos: [],
  });
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ id_lote: "", mine: isOperario });

  const [form, setForm] = useState({
    id_lote: "",
    tipo: "",
    id_cultivo: "",
    fecha_siembra: "",
    fecha_estimada_cosecha: "",
    observaciones: "",
  });

  const [crearNuevoLote, setCrearNuevoLote] = useState(false);
  const [nuevoLote, setNuevoLote] = useState({
    nombre: "",
    ubicacion: "",
    area_m2: "",
  });

  const [selOperarios, setSelOperarios] = useState([]); // ids
  const [leaderId, setLeaderId] = useState(null); // id del líder
  const [plan, setPlan] = useState([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Detalle (modal)
  const [showDetail, setShowDetail] = useState(false);
  const [detail, setDetail] = useState(null); // respuesta de GET /api/siembras/:id

  // ---------- Carga ----------
  const loadMeta = async () => {
    const r = await client.get("/api/siembras/__meta");
    const d = r.data?.data || {};
    setMeta({
      cultivos: d.cultivos || [],
      lotesDisponibles: d.lotesDisponibles || d.lotes || [],
      operarios: d.operarios || [],
      insumos: d.insumos || [],
    });
  };

  const loadRows = async () => {
    const params = {};
    if (filters.id_lote) params.id_lote = filters.id_lote;
    if (filters.mine) params.mine = 1;
    const r = await client.get("/api/siembras", { params });
    setRows(r.data?.data || []);
  };

  useEffect(() => {
    (async () => {
      try {
        await loadMeta();
        await loadRows();
      } catch (e) {
        setError(e?.response?.data?.message || e.message);
      }
    })();
  }, []);

  useEffect(() => {
    loadRows().catch(() => {});
  }, [filters]);

  // ---------- Catálogos dependientes ----------
  const tipos = useMemo(() => {
    const set = new Set(meta.cultivos.map((c) => c.nombre));
    return Array.from(set).sort();
  }, [meta.cultivos]);

  const variedades = useMemo(() => {
    return meta.cultivos
      .filter((c) => !form.tipo || c.nombre === form.tipo)
      .map((c) => ({
        id: c.id_cultivo,
        label: c.variedad || "(Sin variedad)",
        ciclo: c.ciclo_dias,
      }));
  }, [meta.cultivos, form.tipo]);

  const cicloFor = (id_cultivo) =>
    meta.cultivos.find((x) => x.id_cultivo === Number(id_cultivo))?.ciclo_dias ||
    80;

  useEffect(() => {
    if (form.id_cultivo && form.fecha_siembra) {
      setForm((f) => ({
        ...f,
        fecha_estimada_cosecha: addDaysStr(
          f.fecha_siembra,
          cicloFor(f.id_cultivo)
        ),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.id_cultivo, form.fecha_siembra]);

  // Lotes para el filtro (desde listado real)
  const lotesParaFiltro = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => map.set(r.id_lote, r.lote));
    return Array.from(map, ([id, nombre]) => ({ id, nombre })).sort((a, b) =>
      String(a.nombre).localeCompare(String(b.nombre))
    );
  }, [rows]);

  // Líder: opciones y limpieza si se deselecciona
  const leaderOptions = useMemo(() => {
    const setSel = new Set(selOperarios.map(Number));
    return meta.operarios.filter((o) => setSel.has(o.id_usuario));
  }, [selOperarios, meta.operarios]);

  useEffect(() => {
    if (leaderId && !selOperarios.includes(Number(leaderId))) {
      setLeaderId(null);
    }
  }, [selOperarios, leaderId]);

  // ---------- Crear ----------
  const crear = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await client.post("/api/siembras", {
        id_lote: crearNuevoLote ? null : Number(form.id_lote),
        nuevo_lote: crearNuevoLote
          ? {
              nombre: nuevoLote.nombre || null,
              ubicacion: nuevoLote.ubicacion || null,
              area_m2: nuevoLote.area_m2 ? Number(nuevoLote.area_m2) : null,
            }
          : null,
        id_cultivo: Number(form.id_cultivo),
        fecha_siembra: form.fecha_siembra,
        fecha_estimada_cosecha: form.fecha_estimada_cosecha || null,
        observaciones: form.observaciones || null,
        operarios: selOperarios,
        insumos_plan: plan,
        leaderId: leaderId || null,
      });

      // reset
      setForm({
        id_lote: "",
        tipo: "",
        id_cultivo: "",
        fecha_siembra: "",
        fecha_estimada_cosecha: "",
        observaciones: "",
      });
      setCrearNuevoLote(false);
      setNuevoLote({ nombre: "", ubicacion: "", area_m2: "" });
      setSelOperarios([]);
      setLeaderId(null);
      setPlan([]);
      await loadMeta();
      await loadRows();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  };

  // ---------- Acciones ----------
  const cosechar = async (s) => {
    if (!confirm(`Marcar cosecha de siembra #${s.id_siembra}?`)) return;
    await client.patch(`/api/siembras/${s.id_siembra}/cosechar`);
    await loadMeta();
    await loadRows();
  };

  const cambiarMiEstado = async (s, estado) => {
    try {
      await client.patch(`/api/siembras/${s.id_siembra}/mi-estado`, { estado });
      await loadRows();
      if (showDetail && detail?.id_siembra === s.id_siembra) {
        await abrirDetalle(s.id_siembra); // refresca modal si estaba abierto
      }
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const abrirDetalle = async (id) => {
    try {
      const r = await client.get(`/api/siembras/${id}`);
      setDetail(r.data?.data || null);
      setShowDetail(true);
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  if (error) return <div className="text-red-600">Error: {error}</div>;

  const cicloHint = form.id_cultivo ? `${cicloFor(form.id_cultivo)} días` : "";

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Encabezado */}
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Siembras</h1>
      </div>

      {/* Filtros */}
      <div className="mb-6 rounded-xl border border-neutral-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {!isOperario && (
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-neutral-300 text-sky-600"
                checked={!!filters.mine}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, mine: e.target.checked }))
                }
              />
              Solo mis siembras asignadas
            </label>
          )}
          <div className="sm:ml-auto">
            <label className="block text-xs font-medium text-neutral-500">
              Lote
            </label>
            <select
              value={filters.id_lote}
              onChange={(e) =>
                setFilters((f) => ({ ...f, id_lote: e.target.value }))
              }
              className="mt-1 w-64 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">-- Todos --</option>
              {lotesParaFiltro.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Crear */}
      {canEdit && (
        <form
          onSubmit={crear}
          className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-neutral-200 bg-white p-4 md:grid-cols-2"
        >
          <div className="md:col-span-2">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-neutral-300 text-sky-600"
                checked={crearNuevoLote}
                onChange={(e) => setCrearNuevoLote(e.target.checked)}
              />
              Crear nuevo lote
            </label>
          </div>

          {crearNuevoLote ? (
            <>
              <div>
                <label className="block text-xs font-medium text-neutral-500">
                  Nombre (opcional)
                </label>
                <input
                  value={nuevoLote.nombre}
                  onChange={(e) =>
                    setNuevoLote((l) => ({ ...l, nombre: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
                />
                <p className="mt-1 text-xs text-neutral-500">
                  Si lo dejas vacío, se autogenera (p.ej. “Lote 57”).
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500">
                  Ubicación
                </label>
                <input
                  value={nuevoLote.ubicacion}
                  onChange={(e) =>
                    setNuevoLote((l) => ({ ...l, ubicacion: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500">
                  Área m² (opcional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={nuevoLote.area_m2}
                  onChange={(e) =>
                    setNuevoLote((l) => ({ ...l, area_m2: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-medium text-neutral-500">
                Lote *
              </label>
              <select
                required
                value={form.id_lote}
                onChange={(e) =>
                  setForm((f) => ({ ...f, id_lote: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">-- Selecciona (solo libres) --</option>
                {meta.lotesDisponibles.map((l) => (
                  <option key={l.id_lote} value={l.id_lote}>
                    {l.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Tipo de cultivo *
            </label>
            <select
              required
              value={form.tipo}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  tipo: e.target.value,
                  id_cultivo: "",
                  fecha_estimada_cosecha: "",
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">-- Selecciona --</option>
              {tipos.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Variedad *
            </label>
            <select
              required
              value={form.id_cultivo}
              onChange={(e) =>
                setForm((f) => ({ ...f, id_cultivo: e.target.value }))
              }
              disabled={!form.tipo}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none disabled:bg-neutral-100 focus:ring-2 focus:ring-sky-500"
            >
              <option value="">
                {form.tipo ? "-- Selecciona variedad --" : "Primero elige tipo"}
              </option>
              {variedades.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            {form.id_cultivo && (
              <div className="mt-1 text-xs text-neutral-500">
                Ciclo estimado: {cicloHint}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              {form.tipo === "Crisantemo"
                ? "Fecha de trasplante *"
                : "Fecha de siembra *"}
            </label>
            <input
              required
              type="date"
              value={form.fecha_siembra}
              onChange={(e) =>
                setForm((f) => ({ ...f, fecha_siembra: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500">
              Fecha estimada de cosecha
            </label>
            <input
              type="date"
              value={form.fecha_estimada_cosecha}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  fecha_estimada_cosecha: e.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-500">
              Observaciones
            </label>
            <textarea
              value={form.observaciones}
              onChange={(e) =>
                setForm((f) => ({ ...f, observaciones: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
              rows={3}
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-500">
              Operarios asignados
            </label>
            <select
              multiple
              value={selOperarios}
              onChange={(e) =>
                setSelOperarios(
                  Array.from(e.target.selectedOptions).map((o) =>
                    Number(o.value)
                  )
                )
              }
              className="mt-1 w-full min-h-[110px] rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500"
            >
              {meta.operarios.map((o) => (
                <option key={o.id_usuario} value={o.id_usuario}>
                  {o.nombre} ({o.email})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-neutral-500">
              Usa CTRL/SHIFT para seleccionar varios
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-500">
              Operario líder
            </label>
            <select
              value={leaderId || ""}
              onChange={(e) =>
                setLeaderId(e.target.value ? Number(e.target.value) : null)
              }
              disabled={!leaderOptions.length}
              className="mt-1 w-80 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none disabled:bg-neutral-100 focus:ring-2 focus:ring-sky-500"
            >
              <option value="">
                {leaderOptions.length
                  ? "-- Selecciona líder --"
                  : "Selecciona operarios primero"}
              </option>
              {leaderOptions.map((o) => (
                <option key={o.id_usuario} value={o.id_usuario}>
                  {o.nombre} ({o.email})
                </option>
              ))}
            </select>
          </div>

          {/* Plan de insumos */}
          <div className="md:col-span-2">
            <div className="mb-2 text-sm font-medium">Insumos planificados</div>
            <div className="overflow-x-auto rounded-lg border border-neutral-200">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
                  <tr>
                    <th className="px-3 py-2">Insumo</th>
                    <th className="px-3 py-2">Cantidad</th>
                    <th className="px-3 py-2">UM</th>
                    <th className="px-3 py-2">Nota</th>
                    <th className="px-3 py-2 w-16"></th>
                  </tr>
                </thead>
                <tbody>
                  {plan.map((p, idx) => (
                    <tr key={idx} className="border-t">
                      <td className="px-3 py-2">
                        <select
                          value={p.id_insumo || ""}
                          onChange={(e) => {
                            const id = Number(e.target.value) || null;
                            const base = meta.insumos.find(
                              (x) => x.id_insumo === id
                            );
                            setPlan((arr) =>
                              arr.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      id_insumo: id,
                                      id_unidad_medida:
                                        base?.id_unidad_medida || null,
                                    }
                                  : row
                              )
                            );
                          }}
                          className="w-full rounded-lg border border-neutral-300 bg-white px-2 py-1 outline-none focus:ring-2 focus:ring-sky-500"
                        >
                          <option value="">-- Selecciona --</option>
                          {meta.insumos.map((i) => (
                            <option key={i.id_insumo} value={i.id_insumo}>
                              {i.nombre}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="0.001"
                          value={p.cantidad || ""}
                          onChange={(e) =>
                            setPlan((arr) =>
                              arr.map((row, i) =>
                                i === idx
                                  ? { ...row, cantidad: e.target.value }
                                  : row
                              )
                            )
                          }
                          className="w-32 rounded-lg border border-neutral-300 px-2 py-1 outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </td>
                      <td className="px-3 py-2">
                        {
                          meta.insumos.find((x) => x.id_insumo === p.id_insumo)
                            ?.simbolo || "-"
                        }
                      </td>
                      <td className="px-3 py-2">
                        <input
                          value={p.nota || ""}
                          onChange={(e) =>
                            setPlan((arr) =>
                              arr.map((row, i) =>
                                i === idx ? { ...row, nota: e.target.value } : row
                              )
                            )
                          }
                          className="w-full rounded-lg border border-neutral-300 px-2 py-1 outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((arr) => arr.filter((_, i) => i !== idx))
                          }
                          className="rounded-lg border border-neutral-300 px-2 py-1 text-xs hover:bg-neutral-50"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t">
                    <td className="px-3 py-2" colSpan={5}>
                      <button
                        type="button"
                        onClick={() => setPlan((arr) => [...arr, {}])}
                        className="rounded-lg border border-neutral-300 px-3 py-1 text-sm hover:bg-neutral-50"
                      >
                        + Agregar insumo
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button
              disabled={saving}
              className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? "Guardando…" : "Crear siembra"}
            </button>
          </div>
        </form>
      )}

      {/* Listado */}
      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Lote</th>
              <th className="px-4 py-3">Cultivo</th>
              <th className="px-4 py-3">Siembra</th>
              <th className="px-4 py-3">Estimada</th>
              <th className="px-4 py-3">Mi estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const mi = s.mi_estado || null;
              return (
                <tr key={s.id_siembra} className="border-t">
                  <td className="px-4 py-3">{s.id_siembra}</td>
                  <td className="px-4 py-3">{s.lote}</td>
                  <td className="px-4 py-3">
                    {s.cultivo}
                    {s.variedad ? ` · ${s.variedad}` : ""}
                  </td>
                  <td className="px-4 py-3">{s.fecha_siembra}</td>
                  <td className="px-4 py-3">
                    {s.fecha_estimada_cosecha || "—"}
                  </td>
                  <td className="px-4 py-3">
                    {mi ? (
                      <>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white ${badgeClass(
                            mi
                          )}`}
                        >
                          {mi.replace("_", " ")}
                        </span>
                        <div className="mt-1 text-[11px] text-neutral-500">
                          {s.mi_fecha_inicio ? `Inicio: ${s.mi_fecha_inicio}` : ""}
                          {s.mi_fecha_fin ? ` · Fin: ${s.mi_fecha_fin}` : ""}
                        </div>
                      </>
                    ) : (
                      <em className="text-neutral-400">—</em>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap space-x-2">
                    <button
                      onClick={() => abrirDetalle(s.id_siembra)}
                      className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50"
                    >
                      Detalle
                    </button>
                    {isOperario && mi !== "completada" && (
                      <>
                        {mi !== "en_progreso" && (
                          <button
                            onClick={() => cambiarMiEstado(s, "en_progreso")}
                            className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50"
                          >
                            Iniciar
                          </button>
                        )}
                        <button
                          onClick={() => cambiarMiEstado(s, "completada")}
                          className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50"
                        >
                          Completar
                        </button>
                      </>
                    )}
                    {canEdit && !s.fecha_cosecha_real && (
                      <button
                        onClick={() => cosechar(s)}
                        className="rounded-lg bg-red-50 px-3 py-1 text-red-600 hover:bg-red-100"
                      >
                        Cosechar
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-neutral-500"
                >
                  Sin registros
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Detalle */}
      {showDetail && detail && (
        <div
          onClick={() => setShowDetail(false)}
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center">
              <h2 className="flex-1 text-lg font-semibold">
                Siembra #{detail.id_siembra} · {detail.cultivo}
                {detail.variedad ? ` · ${detail.variedad}` : ""}
              </h2>
              <button
                onClick={() => setShowDetail(false)}
                className="rounded-lg border border-neutral-300 px-3 py-1 hover:bg-neutral-50"
              >
                Cerrar
              </button>
            </div>

            <div className="mt-1 text-sm text-neutral-600">
              Lote: <b>{detail.lote}</b> · Siembra: <b>{detail.fecha_siembra}</b>
              {detail.fecha_estimada_cosecha ? (
                <>
                  {" "}
                  · Estimada: <b>{detail.fecha_estimada_cosecha}</b>
                </>
              ) : null}
              {detail.fecha_cosecha_real ? (
                <>
                  {" "}
                  · Cosecha: <b>{detail.fecha_cosecha_real}</b>
                </>
              ) : null}
            </div>

            {detail.observaciones && (
              <div className="mt-3">
                <div className="text-sm font-medium">Observaciones</div>
                <div className="mt-1 whitespace-pre-wrap rounded-lg border border-neutral-200 p-3 text-sm">
                  {detail.observaciones}
                </div>
              </div>
            )}

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <div className="text-sm font-medium">Operarios</div>
                <ul className="mt-2 space-y-1 text-sm">
                  {detail.operarios?.map((o) => (
                    <li key={o.id_usuario}>
                      <span className="font-medium">{o.nombre}</span>{" "}
                      <span className="text-neutral-500">({o.email})</span>{" "}
                      {o.lider ? (
                        <span className="text-sky-600">· Líder</span>
                      ) : null}
                      {" — "}
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] text-white ${badgeClass(
                          o.estado
                        )}`}
                      >
                        {o.estado?.replace("_", " ")}
                      </span>
                      {o.fecha_inicio && <> · Inicio: {o.fecha_inicio}</>}
                      {o.fecha_fin && <> · Fin: {o.fecha_fin}</>}
                      {typeof o.minutos === "number" && (
                        <> · {Math.round(o.minutos / 60)} h</>
                      )}
                    </li>
                  ))}
                </ul>

                {detail.mi_asignacion && (
                  <div className="mt-2 text-xs text-neutral-600">
                    <span className="font-medium">Mi asignación:</span>{" "}
                    {detail.mi_asignacion.estado?.replace("_", " ")}
                    {detail.mi_asignacion.fecha_inicio && (
                      <> · Inicio: {detail.mi_asignacion.fecha_inicio}</>
                    )}
                    {detail.mi_asignacion.fecha_fin && (
                      <> · Fin: {detail.mi_asignacion.fecha_fin}</>
                    )}
                  </div>
                )}
              </div>

              <div>
                <div className="text-sm font-medium">Insumos planificados</div>
                {detail.insumos_plan?.length ? (
                  <div className="mt-2 overflow-hidden rounded-lg border border-neutral-200">
                    <table className="w-full text-sm">
                      <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
                        <tr>
                          <th className="px-3 py-2">Insumo</th>
                          <th className="px-3 py-2">Cantidad</th>
                          <th className="px-3 py-2">Nota</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.insumos_plan.map((i, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="px-3 py-2">{i.nombre}</td>
                            <td className="px-3 py-2">
                              {i.cantidad} {i.simbolo || ""}
                            </td>
                            <td className="px-3 py-2">{i.nota || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="mt-2 text-sm text-neutral-500">— Sin plan —</div>
                )}
              </div>
            </div>

            <div className="mt-4">
              <div className="text-sm font-medium">Resumen</div>
              {detail.resumen ? (
                <div className="mt-1 text-sm text-neutral-700">
                  Pendientes: <b>{detail.resumen.pendientes}</b> · En progreso:{" "}
                  <b>{detail.resumen.en_progreso}</b> · Completadas:{" "}
                  <b>{detail.resumen.completadas}</b> · Total horas (sumadas):{" "}
                  <b>{detail.resumen.total_horas}</b>
                </div>
              ) : (
                <div className="mt-1 text-sm text-neutral-500">—</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
