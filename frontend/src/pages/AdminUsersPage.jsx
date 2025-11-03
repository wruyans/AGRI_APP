// frontend/src/pages/AdminUsersPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import client from "../api/client";

/* ====== UI helpers ====== */
function Badge({ children, tone = "gray" }) {
  const map = {
    gray: "bg-gray-100 text-gray-700 ring-gray-200",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    red: "bg-rose-50 text-rose-700 ring-rose-200",
    blue: "bg-sky-50 text-sky-700 ring-sky-200",
    amber: "bg-amber-50 text-amber-700 ring-amber-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${map[tone]}`}>
      {children}
    </span>
  );
}

function PillButton({ children, onClick, variant = "ghost", ...rest }) {
  const base = "inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-sm font-medium transition";
  const variants = {
    primary: "bg-emerald-600 text-white hover:bg-emerald-700",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
    ghost: "border border-gray-300 bg-white hover:bg-gray-50 text-gray-700",
  };
  return (
    <button onClick={onClick} className={`${base} ${variants[variant]}`} {...rest}>
      {children}
    </button>
  );
}

function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 id="modal-title" className="text-base font-semibold text-gray-900">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 inline-flex h-8 w-8 items-center justify-center rounded-md"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
        <div className="p-4">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/* ====== Página ====== */
export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [rolesCat, setRolesCat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  // Toolbar state
  const [q, setQ] = useState("");
  const [onlyActive, setOnlyActive] = useState(false);

  // Role editor
  const [editingUser, setEditingUser] = useState(null);
  const [selRoles, setSelRoles] = useState([]);
  const [savingRoles, setSavingRoles] = useState(false);

  // Toast simple
  const [toast, setToast] = useState(null);
  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const load = async () => {
    const [u, r] = await Promise.all([
      client.get("/api/admin/users"),
      client.get("/api/admin/users/__meta/roles/all"),
    ]);
    setUsers(u.data?.data || []);
    setRolesCat(r.data?.data || []);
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
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (users || [])
      .filter((u) => (onlyActive ? !!u.activo : true))
      .filter((u) => {
        if (!s) return true;
        const hay = `${u.nombre ?? ""} ${u.email ?? ""} ${(u.roles || []).join(" ")}`.toLowerCase();
        return hay.includes(s);
      })
      .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));
  }, [users, q, onlyActive]);

  const resetPwd = async (u) => {
    const pwd = prompt(`Nueva contraseña para ${u.email}:`);
    if (pwd == null) return;
    if (!pwd || pwd.length < 6) return alert("La contraseña debe tener 6+ caracteres.");
    try {
      await client.post(`/api/admin/users/${u.id_usuario}/reset-password`, { password: pwd });
      notify("Contraseña actualizada");
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const toggleActive = async (u) => {
    if (u.activo) {
      if (!confirm(`¿Deshabilitar a ${u.email}?`)) return;
      await client.post(`/api/admin/users/${u.id_usuario}/disable`);
      notify("Usuario deshabilitado");
    } else {
      await client.post(`/api/admin/users/${u.id_usuario}/enable`);
      notify("Usuario habilitado");
    }
    await load();
  };

  const removeUser = async (u) => {
    if (!confirm(`¿Eliminar definitivamente a ${u.email}? Esta acción no se puede deshacer.`)) return;
    try {
      await client.delete(`/api/admin/users/${u.id_usuario}`);
      notify("Usuario eliminado");
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    }
  };

  const openRoleEditor = (u) => {
    setEditingUser(u);
    setSelRoles(u.roles || []);
  };

  const toggleRole = (code) => {
    setSelRoles((prev) => (prev.includes(code) ? prev.filter((r) => r !== code) : [...prev, code]));
  };

  const saveRoles = async () => {
    try {
      setSavingRoles(true);
      await client.put(`/api/admin/users/${editingUser.id_usuario}/roles`, { roles: selRoles });
      setEditingUser(null);
      notify("Roles actualizados");
      await load();
    } catch (e) {
      alert(e?.response?.data?.message || e.message);
    } finally {
      setSavingRoles(false);
    }
  };

  /* ========== Render ========== */

  if (err) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <div className="rounded-lg bg-rose-50 text-rose-700 px-4 py-3">{err}</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 lg:p-6">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Gestión de Usuarios</h1>
          <p className="text-sm text-gray-500">Crea, habilita/deshabilita, reasigna roles y restablece contraseñas.</p>
        </div>
        <Link
          to="/admin/users/new"
          className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          + Crear usuario
        </Link>
      </div>

      {/* Toolbar */}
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
              placeholder="Buscar por nombre, email o rol…"
              className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
            />
            Solo activos
          </label>
        </div>
      </div>

      {/* Tabla (desktop) + Cards (mobile) */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {/* Desktop table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs text-gray-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Activo</th>
                <th className="px-4 py-3">Roles</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <tr key={i} className="border-t animate-pulse">
                    <td className="px-4 py-3"><div className="h-4 w-10 bg-gray-200 rounded" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-40 bg-gray-200 rounded" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-56 bg-gray-200 rounded" /></td>
                    <td className="px-4 py-3"><div className="h-5 w-16 bg-gray-200 rounded-full" /></td>
                    <td className="px-4 py-3"><div className="h-5 w-48 bg-gray-200 rounded" /></td>
                    <td className="px-4 py-3 text-right"><div className="h-8 w-48 bg-gray-200 rounded" /></td>
                  </tr>
                ))
              ) : filtered.length ? (
                filtered.map((u) => (
                  <tr key={u.id_usuario} className="border-t">
                    <td className="px-4 py-3">{u.id_usuario}</td>
                    <td className="px-4 py-3">{u.nombre ?? "—"}</td>
                    <td className="px-4 py-3">{u.email}</td>
                    <td className="px-4 py-3">
                      {u.activo ? <Badge tone="green">Activo</Badge> : <Badge tone="red">Inactivo</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      {(u.roles || []).length ? (
                        <div className="flex flex-wrap gap-1">
                          {(u.roles || []).map((r) => (
                            <Badge key={r} tone="blue">{r}</Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <PillButton onClick={() => openRoleEditor(u)}>Editar roles</PillButton>
                      <PillButton onClick={() => resetPwd(u)}>Restablecer</PillButton>
                      <PillButton onClick={() => toggleActive(u)}>
                        {u.activo ? "Deshabilitar" : "Habilitar"}
                      </PillButton>
                      <PillButton variant="danger" onClick={() => removeUser(u)}>
                        Eliminar
                      </PillButton>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-4 py-10 text-center text-gray-500" colSpan={6}>
                    Sin resultados
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden divide-y divide-gray-200">
          {loading
            ? [...Array(4)].map((_, i) => (
                <div key={i} className="p-4 animate-pulse">
                  <div className="h-4 w-40 bg-gray-200 rounded mb-2" />
                  <div className="h-4 w-56 bg-gray-200 rounded mb-2" />
                  <div className="h-5 w-20 bg-gray-200 rounded mb-3" />
                  <div className="h-8 w-full bg-gray-200 rounded" />
                </div>
              ))
            : filtered.length
            ? filtered.map((u) => (
                <div key={u.id_usuario} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="text-base font-semibold">{u.nombre ?? "—"}</div>
                    {u.activo ? <Badge tone="green">Activo</Badge> : <Badge tone="red">Inactivo</Badge>}
                  </div>
                  <div className="text-sm text-gray-600">{u.email}</div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {(u.roles || []).length ? (
                      (u.roles || []).map((r) => <Badge tone="blue" key={r}>{r}</Badge>)
                    ) : (
                      <span className="text-gray-400 text-sm">Sin roles</span>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <PillButton onClick={() => openRoleEditor(u)}>Roles</PillButton>
                    <PillButton onClick={() => resetPwd(u)}>Restablecer</PillButton>
                    <PillButton onClick={() => toggleActive(u)}>
                      {u.activo ? "Deshabilitar" : "Habilitar"}
                    </PillButton>
                    <PillButton variant="danger" onClick={() => removeUser(u)}>
                      Eliminar
                    </PillButton>
                  </div>
                </div>
              ))
            : <div className="p-6 text-center text-gray-500">Sin resultados</div>}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 rounded-lg bg-gray-900 text-white text-sm px-3 py-2 shadow-lg">
          {toast}
        </div>
      )}

      {/* Modal: Editar Roles */}
      <Modal
        open={!!editingUser}
        onClose={() => setEditingUser(null)}
        title={editingUser ? `Editar roles — ${editingUser.email}` : "Editar roles"}
        footer={
          <>
            <PillButton onClick={() => setEditingUser(null)}>Cancelar</PillButton>
            <PillButton variant="primary" onClick={saveRoles} disabled={savingRoles}>
              {savingRoles ? "Guardando…" : "Guardar cambios"}
            </PillButton>
          </>
        }
      >
        {editingUser && (
          <div className="space-y-3">
            <div className="rounded-lg border border-gray-200 p-3">
              <div className="text-xs text-gray-500 mb-2">Selecciona los roles</div>
              <div className="flex flex-wrap gap-2">
                {rolesCat.map((r) => {
                  const checked = selRoles.includes(r.codigo);
                  return (
                    <label
                      key={r.codigo}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm cursor-pointer ${
                        checked ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-gray-300 bg-white text-gray-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                        checked={checked}
                        onChange={() => toggleRole(r.codigo)}
                      />
                      {r.codigo}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
              <p className="font-medium text-gray-700 mb-1">Notas:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li><b>ADMIN</b>: control total (usuarios, roles, catálogos).</li>
                <li><b>ENCARGADO</b>: operaciones y seguimiento de producción.</li>
                <li><b>OPERARIO</b>: ejecución de tareas y reporte de incidencias.</li>
                <li><b>ADMINISTRATIVO</b>: inventario y reportes.</li>
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
