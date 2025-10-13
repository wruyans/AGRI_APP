import React, { useEffect, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../auth/AuthContext';

export default function LotesPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('ADMIN') || hasRole('ENCARGADO');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({ nombre:'', ubicacion:'', area_m2:'' });

  const load = async () => {
    const r = await client.get('/api/lotes');
    setRows(r.data?.data || []);
  };

  useEffect(() => { load().catch(e=>setError(e?.response?.data?.message || e.message)); }, []);

  const crear = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await client.post('/api/lotes', {
        nombre: form.nombre, ubicacion: form.ubicacion, area_m2: form.area_m2 || null
      });
      setForm({ nombre:'', ubicacion:'', area_m2:'' });
      await load();
    } catch (e) { alert(e?.response?.data?.message || e.message); }
    finally { setSaving(false); }
  };

  const toggle = async (l) => {
    if (l.activo) await client.post(`/api/lotes/${l.id_lote}/disable`);
    else await client.post(`/api/lotes/${l.id_lote}/enable`);
    await load();
  };

  if (error) return <div style={{color:'crimson'}}>Error: {error}</div>;

  return (
    <div style={{ maxWidth: 900, margin:'24px auto', fontFamily:'system-ui,sans-serif' }}>
      <h1>Lotes</h1>

      {canEdit && (
        <form onSubmit={crear} style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr auto', gap:8, marginBottom:16 }}>
          <input placeholder="Nombre *" required value={form.nombre} onChange={e=>setForm({...form, nombre:e.target.value})}/>
          <input placeholder="Ubicación" value={form.ubicacion} onChange={e=>setForm({...form, ubicacion:e.target.value})}/>
          <input placeholder="Área (m²)" type="number" step="0.01" value={form.area_m2} onChange={e=>setForm({...form, area_m2:e.target.value})}/>
          <button disabled={saving}>{saving ? 'Guardando…' : 'Agregar'}</button>
        </form>
      )}

      <table border="1" cellPadding="6" style={{ width:'100%', borderCollapse:'collapse' }}>
        <thead><tr><th>ID</th><th>Nombre</th><th>Ubicación</th><th>Área (m²)</th><th>Activo</th><th>Acciones</th></tr></thead>
        <tbody>
          {rows.map(l => (
            <tr key={l.id_lote}>
              <td>{l.id_lote}</td>
              <td>{l.nombre}</td>
              <td>{l.ubicacion || '-'}</td>
              <td>{l.area_m2 ?? '-'}</td>
              <td>{l.activo ? 'Sí' : 'No'}</td>
              <td>
                {canEdit && (
                  <button onClick={() => toggle(l)}>{l.activo ? 'Deshabilitar' : 'Habilitar'}</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
