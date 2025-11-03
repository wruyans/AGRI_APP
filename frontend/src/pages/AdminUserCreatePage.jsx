// frontend/src/pages/AdminUserCreatePage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import client from "../api/client";

/* ===== UI helpers ===== */
function PillButton({ children, variant = "primary", className = "", ...rest }) {
  const base =
    "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-offset-2";
  const map = {
    primary: "bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500",
    ghost: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 focus:ring-gray-400",
    danger: "bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-500",
  };
  return (
    <button className={`${base} ${map[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 rounded-lg bg-gray-900 px-3 py-2 text-sm text-white shadow-lg">
      {message}
    </div>
  );
}

/* ===== Page ===== */
export default function AdminUserCreatePage() {
  const nav = useNavigate();
  const [rolesCat, setRolesCat] = useState([]);
  const [saving, setSaving] = useState(false);
  const [serverErr, setServerErr] = useState(null);
  const [toast, setToast] = useState(null);

  const [form, setForm] = useState({
    nombre: "",
    email: "",
    password: "",
    confirm: "",
    activo: true,
    roles: ["OPERARIO"],
  });

  // Cargar catálogo de roles
  useEffect(() => {
    (async () => {
      try {
        const r = await client.get("/api/admin/users/__meta/roles/all");
        setRolesCat(r.data?.data || []);
      } catch (e) {
        setServerErr(e?.response?.data?.message || e.message);
      }
    })();
  }, []);

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const toggleRole = (code) => {
    setForm((f) => ({
      ...f,
      roles: f.roles.includes(code)
        ? f.roles.filter((r) => r !== code)
        : [...f.roles, code],
    }));
  };

  /* ===== Simple client-side validation ===== */
  const emailOk = useMemo(() => /\S+@\S+\.\S+/.test(form.email.trim()), [form.email]);
  const passStrength = useMemo(() => {
    const p = form.password;
    if (!p) return 0;
    let score = 0;
    if (p.length >= 6) score++;
    if (p.length >= 10) score++;
    if (/[A-Z]/.test(p)) score++;
    if (/[a-z]/.test(p)) score++;
    if (/\d/.test(p)) score++;
    if (/[^A-Za-z0-9]/.test(p)) score++;
    return Math.min(score, 5); // 0..5
  }, [form.password]);

  const passMatch = useMemo(() => form.password === form.confirm && !!form.password, [form.password, form.confirm]);

  const canSubmit =
    form.nombre.trim().length > 0 &&
    emailOk &&
    form.password.length >= 6 &&
    passMatch &&
    form.roles.length > 0 &&
    !saving;

  const strengthLabel = ["Muy débil", "Débil", "Aceptable", "Buena", "Fuerte", "Excelente"][passStrength];

  const onSubmit = async (e) => {
    e.preventDefault();
    setServerErr(null);

    if (!emailOk) return setServerErr("El email no es válido.");
    if (!passMatch) return setServerErr("Las contraseñas no coinciden.");
    if (form.password.length < 6) return setServerErr("La contraseña debe tener 6+ caracteres.");
    if (!form.roles.length) return setServerErr("Selecciona al menos un rol.");

    setSaving(true);
    try {
      await client.post("/api/admin/users", {
        nombre: form.nombre.trim(),
        email: form.email.trim(),
        password: form.password,
        activo: form.activo ? 1 : 0,
        roles: form.roles,
      });
      setToast("Usuario creado");
      setTimeout(() => nav("/admin/users", { replace: true }), 600);
    } catch (e) {
      setServerErr(e?.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl p-4 lg:p-6">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Crear usuario</h1>
          <p className="text-sm text-gray-500">Completa los datos, asigna roles y define el estado.</p>
        </div>
        <Link
          to="/admin/users"
          className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          ← Volver
        </Link>
      </div>

      {/* Card */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Nombre */}
          <div>
            <label className="block text-xs font-medium text-gray-600">Nombre *</label>
            <input
              required
              value={form.nombre}
              onChange={(e) => setField("nombre", e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="Nombre y apellido"
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-medium text-gray-600">Email *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                emailOk ? "border-gray-300 focus:ring-emerald-500" : "border-rose-300 focus:ring-rose-400"
              }`}
              placeholder="usuario@dominio.com"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-medium text-gray-600">Contraseña *</label>
            <input
              type="password"
              required
              value={form.password}
              onChange={(e) => setField("password", e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="Mínimo 6 caracteres"
            />
            {/* Strength meter */}
            {form.password && (
              <div className="mt-1">
                <div className="h-1.5 w-full rounded bg-gray-100">
                  <div
                    className={`h-full rounded ${
                      passStrength <= 1
                        ? "bg-rose-500"
                        : passStrength === 2
                        ? "bg-amber-500"
                        : "bg-emerald-600"
                    }`}
                    style={{ width: `${(passStrength / 5) * 100}%` }}
                  />
                </div>
                <div className="mt-1 text-[11px] text-gray-500">{strengthLabel}</div>
              </div>
            )}
          </div>

          {/* Confirm */}
          <div>
            <label className="block text-xs font-medium text-gray-600">Confirmar contraseña *</label>
            <input
              type="password"
              required
              value={form.confirm}
              onChange={(e) => setField("confirm", e.target.value)}
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                passMatch || !form.confirm
                  ? "border-gray-300 focus:ring-emerald-500"
                  : "border-rose-300 focus:ring-rose-400"
              }`}
              placeholder="Repite la contraseña"
            />
            {!passMatch && form.confirm && (
              <div className="mt-1 text-[11px] text-rose-600">Las contraseñas no coinciden.</div>
            )}
          </div>

          {/* Roles */}
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-600">Roles *</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {rolesCat.map((r) => {
                const checked = form.roles.includes(r.codigo);
                return (
                  <label
                    key={r.codigo}
                    className={`inline-flex cursor-pointer select-none items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                      checked
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-gray-300 bg-white text-gray-700"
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
              {!rolesCat.length && (
                <div className="text-sm text-gray-500">No hay roles disponibles en el catálogo.</div>
              )}
            </div>
          </div>

          {/* Activo */}
          <div className="flex items-center gap-2">
            <input
              id="activo"
              type="checkbox"
              checked={form.activo}
              onChange={(e) => setField("activo", e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <label htmlFor="activo" className="text-sm text-gray-700">
              Usuario activo
            </label>
          </div>

          {/* Server error */}
          {serverErr && (
            <div className="md:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {serverErr}
            </div>
          )}

          {/* Actions */}
          <div className="md:col-span-2 mt-1 flex flex-wrap items-center justify-end gap-2">
            <Link
              to="/admin/users"
              className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </Link>
            <PillButton type="submit" disabled={!canSubmit} className={!canSubmit ? "opacity-60" : ""}>
              {saving ? "Guardando…" : "Guardar usuario"}
            </PillButton>
          </div>
        </form>
      </div>

      {/* Toast */}
      <Toast message={toast} />
    </div>
  );
}
