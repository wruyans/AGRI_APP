import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [rolesCat, setRolesCat] = useState([]);
  const [error, setError] = useState(null);

  // estado del editor de roles
  const [editingUser, setEditingUser] = useState(null);
  const [selRoles, setSelRoles] = useState([]);

  const load = async () => {
    const [u, r] = await Promise.all([
      client.get('/api/admin/users'),
      client.get('/api/admin/users/__meta/roles/all')
    ]);
    setUsers(u.data?.data || []);
    setRolesCat(r.data?.data || []);
  };

  useEffect(() => {
    load().catch(e=>setError(e?.response?.data?.message || e.message));
  }, []);

  const resetPwd = async (u) => {
    const pwd = prompt(`Nueva contraseña para ${u.email}:`);
    if (!pwd) return;
    if (pwd.length < 6) return alert('Debe tener 6+ caracteres');
    await client.post(`/api/admin/users/${u.id_usuario}/reset-password`, { password: pwd });
    alert('Contraseña actualizada');
  };

  const toggleActive = async (u) => {
    if (u.activo) await client.post(`/api/admin/users/${u.id_usuario}/disable`);
    else          await client.post(`/api/admin/users/${u.id_usuario}/enable`);
    await load();
  };

  const removeUser = async (u) => {
    if (!confirm(`¿Eliminar definitivamente a ${u.email}?`)) return;
    try {
      await client.delete(`/api/admin/users/${u.id_usuario}`);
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
    setSelRoles(prev => prev.includes(code) ? prev.filter(r=>r!==code) : [...prev, code]);
  };

  const saveRoles = async () => {
    await client.put(`/api/admin/users/${editingUser.id_usuario}/roles`, { roles: selRoles });
    setEditingUser(null);
    await load();
  };

  if (error) return <div style={{color:'crimson'}}>Error: {error}</div>;

  return (
    <div style={{ maxWidth: 1000, margin: '24px auto', fontFamily:'system-ui,sans-serif' }}>
      <h1>Gestión de Usuarios</h1>

      <div style={{ marginBottom: 12 }}>
        <Link to="/admin/users/new"><button>+ Crear usuario</button></Link>
      </div>

      <table border="1" cellPadding="6" style={{ width:'100%', borderCollapse:'collapse' }}>
        <thead>
          <tr>
            <th>ID</th><th>Nombre</th><th>Email</th><th>Activo</th><th>Roles</th><th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {users.map(u => (
            <tr key={u.id_usuario}>
              <td>{u.id_usuario}</td>
              <td>{u.nombre}</td>
              <td>{u.email}</td>
              <td>{u.activo ? 'Sí' : 'No'}</td>
              <td>{(u.roles||[]).join(', ')}</td>
              <td style={{ whiteSpace:'nowrap' }}>
                <button onClick={() => openRoleEditor(u)}>Editar roles</button>{' '}
                <button onClick={() => resetPwd(u)}>Restablecer</button>{' '}
                <button onClick={() => toggleActive(u)}>{u.activo ? 'Deshabilitar' : 'Habilitar'}</button>{' '}
                <button onClick={() => removeUser(u)} style={{ color:'crimson' }}>Eliminar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {editingUser && (
        <div style={{ marginTop: 16, padding: 12, border: '1px solid #ddd', borderRadius: 8 }}>
          <strong>Editar roles de {editingUser.email}</strong>
          <div style={{ marginTop: 8 }}>
            {rolesCat.map(r => (
              <label key={r.codigo} style={{ marginRight: 14 }}>
                <input
                  type="checkbox"
                  checked={selRoles.includes(r.codigo)}
                  onChange={() => toggleRole(r.codigo)}
                /> {r.codigo}
              </label>
            ))}
          </div>
          <div style={{ marginTop: 10 }}>
            <button onClick={saveRoles}>Guardar</button>{' '}
            <button onClick={() => setEditingUser(null)} type="button">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
