import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';

export default function AdminUserCreatePage() {
  const nav = useNavigate();
  const [rolesCat, setRolesCat] = useState([]);
  const [form, setForm] = useState({
    nombre: '', email: '', password: '', confirm: '', activo: true, roles: ['OPERARIO']
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await client.get('/api/admin/users/__meta/roles/all');
      setRolesCat(r.data?.data || []);
    })().catch(e => setError(e?.response?.data?.message || e.message));
  }, []);

  const toggleRole = (code) => {
    setForm(f => ({
      ...f,
      roles: f.roles.includes(code) ? f.roles.filter(r => r !== code) : [...f.roles, code]
    }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirm) return setError('Las contraseñas no coinciden');
    if (form.password.length < 6)      return setError('La contraseña debe tener 6+ caracteres');

    setSaving(true);
    try {
      await client.post('/api/admin/users', {
        nombre: form.nombre.trim(),
        email: form.email.trim(),
        password: form.password,
        activo: form.activo ? 1 : 0,
        roles: form.roles
      });
      nav('/admin/users', { replace: true });
    } catch (e) {
      setError(e?.response?.data?.message || e.message);
    } finally { setSaving(false); }
  };

  return (
    <div style={{ maxWidth: 900, margin: '24px auto', fontFamily: 'system-ui,sans-serif' }}>
      <h1>Crear usuario</h1>

      <form onSubmit={onSubmit} style={{ display:'grid', gap:12, gridTemplateColumns:'1fr 1fr' }}>
        <div>
          <label>Nombre *</label>
          <input value={form.nombre} onChange={e=>setForm({...form, nombre:e.target.value})} required style={{width:'100%',padding:8}}/>
        </div>

        <div>
          <label>Email *</label>
          <input type="email" value={form.email} onChange={e=>setForm({...form, email:e.target.value})} required style={{width:'100%',padding:8}}/>
        </div>

        <div>
          <label>Contraseña *</label>
          <input type="password" value={form.password} onChange={e=>setForm({...form, password:e.target.value})} required style={{width:'100%',padding:8}}/>
        </div>

        <div>
          <label>Confirmar contraseña *</label>
          <input type="password" value={form.confirm} onChange={e=>setForm({...form, confirm:e.target.value})} required style={{width:'100%',padding:8}}/>
        </div>

        <div style={{ gridColumn:'1 / span 2' }}>
          <label>Roles</label><br/>
          {rolesCat.map(r => (
            <label key={r.codigo} style={{ marginRight:14 }}>
              <input
                type="checkbox"
                checked={form.roles.includes(r.codigo)}
                onChange={()=>toggleRole(r.codigo)}
              /> {r.codigo}
            </label>
          ))}
        </div>

        <div>
          <label>
            <input type="checkbox" checked={form.activo} onChange={e=>setForm({...form, activo:e.target.checked})}/>
            {' '}Activo
          </label>
        </div>

        {error && <div style={{ color:'crimson', gridColumn:'1 / span 2' }}>Error: {error}</div>}

        <div style={{ gridColumn:'1 / span 2', display:'flex', gap:8 }}>
          <button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
          <Link to="/admin/users"><button type="button">Cancelar</button></Link>
        </div>
      </form>
    </div>
  );
}
