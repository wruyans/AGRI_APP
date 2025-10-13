import React, { useEffect, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../auth/AuthContext';

export default function ProveedoresPage() {
  const { hasRole } = useAuth();
  const canEditProv = hasRole('ADMIN') || hasRole('ENCARGADO') || hasRole('ADMINISTRATIVO');
  const canToggle   = hasRole('ADMIN') || hasRole('ENCARGADO');

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ insumos: [] });
  const [sel, setSel] = useState(null);            // proveedor seleccionado
  const [precios, setPrecios] = useState([]);      // lista de precios del proveedor
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [formProv, setFormProv] = useState({ nombre:'', telefono:'', email:'', direccion:'' });
  const [formPrecio, setFormPrecio] = useState({ id_insumo:'', precio_unitario:'', tiempo_entrega_dias:'' });

  const loadProveedores = async () => {
    const r = await client.get('/api/proveedores');
    setRows(r.data?.data || []);
  };
  const loadMeta = async () => {
    const r = await client.get('/api/proveedores/__meta');
    setMeta(r.data?.data || { insumos: [] });
  };
  const loadPrecios = async (id_proveedor) => {
    const r = await client.get(`/api/proveedores/${id_proveedor}/insumos`);
    setPrecios(r.data?.data || []);
  };

  useEffect(() => {
    (async () => {
      try { await Promise.all([loadMeta(), loadProveedores()]); }
      catch (e) { setError(e?.response?.data?.message || e.message); }
    })();
  }, []);

  const crearProv = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await client.post('/api/proveedores', formProv);
      setFormProv({ nombre:'', telefono:'', email:'', direccion:'' });
      await loadProveedores();
    } catch (e) { alert(e?.response?.data?.message || e.message); }
    finally { setSaving(false); }
  };

  const toggleProv = async (p) => {
    if (p.activo) await client.post(`/api/proveedores/${p.id_proveedor}/disable`);
    else await client.post(`/api/proveedores/${p.id_proveedor}/enable`);
    await loadProveedores();
    if (sel?.id_proveedor === p.id_proveedor) {
      const upd = (await client.get('/api/proveedores')).data?.data?.find(x => x.id_proveedor === p.id_proveedor);
      setSel(upd || null);
    }
  };

  const selectProv = async (p) => {
    setSel(p);
    await loadPrecios(p.id_proveedor);
  };

  const upsertPrecio = async (e) => {
    e.preventDefault();
    if (!sel) return;
    try {
      await client.post(`/api/proveedores/${sel.id_proveedor}/insumos`, {
        id_insumo: Number(formPrecio.id_insumo),
        precio_unitario: Number(formPrecio.precio_unitario),
        tiempo_entrega_dias: formPrecio.tiempo_entrega_dias ? Number(formPrecio.tiempo_entrega_dias) : null
      });
      setFormPrecio({ id_insumo:'', precio_unitario:'', tiempo_entrega_dias:'' });
      await loadPrecios(sel.id_proveedor);
    } catch (e) { alert(e?.response?.data?.message || e.message); }
  };

  const removePrecio = async (pi) => {
    if (!sel) return;
    if (!confirm(`Eliminar ${pi.insumo} del proveedor?`)) return;
    await client.delete(`/api/proveedores/${sel.id_proveedor}/insumos/${pi.id_insumo}`);
    await loadPrecios(sel.id_proveedor);
  };

  if (error) return <div style={{ color:'crimson' }}>Error: {error}</div>;

  return (
    <div style={{ maxWidth: 1200, margin:'24px auto', fontFamily:'system-ui,sans-serif', display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
      <div>
        <h1>Proveedores</h1>

        {canEditProv && (
          <form onSubmit={crearProv} style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:16 }}>
            <input required placeholder="Nombre *" value={formProv.nombre} onChange={e=>setFormProv(f=>({ ...f, nombre:e.target.value }))}/>
            <input placeholder="Teléfono" value={formProv.telefono} onChange={e=>setFormProv(f=>({ ...f, telefono:e.target.value }))}/>
            <input placeholder="Email" value={formProv.email} onChange={e=>setFormProv(f=>({ ...f, email:e.target.value }))}/>
            <input placeholder="Dirección" value={formProv.direccion} onChange={e=>setFormProv(f=>({ ...f, direccion:e.target.value }))}/>
            <button disabled={saving} style={{ gridColumn:'1 / span 2' }}>{saving ? 'Guardando…' : 'Agregar proveedor'}</button>
          </form>
        )}

        <table border="1" cellPadding="6" style={{ width:'100%', borderCollapse:'collapse' }}>
          <thead><tr><th>Nombre</th><th>Teléfono</th><th>Email</th><th>Activo</th><th>Acciones</th></tr></thead>
          <tbody>
            {rows.map(p => (
              <tr key={p.id_proveedor} style={{ background: sel?.id_proveedor === p.id_proveedor ? '#f6f9ff' : 'transparent' }}>
                <td>{p.nombre}</td>
                <td>{p.telefono || '-'}</td>
                <td>{p.email || '-'}</td>
                <td>{p.activo ? 'Sí' : 'No'}</td>
                <td>
                  {canToggle && <button onClick={() => toggleProv(p)}>{p.activo ? 'Deshabilitar' : 'Habilitar'}</button>}{' '}
                  <button onClick={() => selectProv(p)}>Precios</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Panel de lista de precios */}
      <div>
        <h2>Lista de precios {sel ? `· ${sel.nombre}` : ''}</h2>
        {!sel ? (
          <p>Selecciona un proveedor para gestionar sus precios.</p>
        ) : (
          <>
            <form onSubmit={upsertPrecio} style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr auto', gap:8, marginBottom:12 }}>
              <select required value={formPrecio.id_insumo} onChange={e=>setFormPrecio(f=>({ ...f, id_insumo:e.target.value }))}>
                <option value="">Insumo *</option>
                {meta.insumos.map(i => <option key={i.id_insumo} value={i.id_insumo}>{i.nombre}</option>)}
              </select>
              <input required type="number" step="0.0001" placeholder="Precio *" value={formPrecio.precio_unitario} onChange={e=>setFormPrecio(f=>({ ...f, precio_unitario:e.target.value }))}/>
              <input type="number" step="1" placeholder="Entrega (días)" value={formPrecio.tiempo_entrega_dias} onChange={e=>setFormPrecio(f=>({ ...f, tiempo_entrega_dias:e.target.value }))}/>
              <button>Guardar</button>
            </form>

            <table border="1" cellPadding="6" style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead><tr><th>Insumo</th><th>Precio</th><th>Tiempo (días)</th><th></th></tr></thead>
              <tbody>
                {precios.map(pi => (
                  <tr key={pi.id_proveedor_insumo}>
                    <td>{pi.insumo}</td>
                    <td>{pi.precio_unitario}</td>
                    <td>{pi.tiempo_entrega_dias ?? '-'}</td>
                    <td><button onClick={() => removePrecio(pi)}>Quitar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
