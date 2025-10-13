import React, { useEffect, useState } from 'react';
import client from '../api/client';

export default function ItemsPage() {
  const [items, setItems] = useState([]);
  const [nombre, setNombre] = useState('');
  const [editId, setEditId] = useState(null);
  const [editNombre, setEditNombre] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const res = await client.get('/api/items');
        if (!cancel) setItems(res.data.data || []);
      } catch (err) {
        if (!cancel) setError(err?.response?.data?.message || err.message);
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => { cancel = true; };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await client.post('/api/items', { nombre });
      setItems((prev) => [...prev, res.data.data]);
      setNombre('');
    } catch (err) {
      alert(err?.response?.data?.message || err.message);
    }
  };

  const startEdit = (item) => { setEditId(item.id); setEditNombre(item.nombre); };

  const confirmEdit = async () => {
    try {
      const res = await client.put(`/api/items/${editId}`, { nombre: editNombre });
      setItems((prev) => prev.map((i) => (i.id === editId ? res.data.data : i)));
      setEditId(null); setEditNombre('');
    } catch (err) { alert(err?.response?.data?.message || err.message); }
  };

  const cancelEdit = () => { setEditId(null); setEditNombre(''); };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este item?')) return;
    try {
      await client.delete(`/api/items/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) { alert(err?.response?.data?.message || err.message); }
  };

  if (loading) return <div>Conectando con backend…</div>;
  if (error) return <div style={{ color: 'crimson' }}>Error: {error}</div>;

  return (
    <div style={{ maxWidth: 600, margin: '24px auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1>CRUD de Items</h1>

      <form onSubmit={handleCreate} style={{ marginBottom: 16 }}>
        <input
          placeholder="Nombre del item"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          style={{ padding: 8, width: '70%' }}
        />
        <button type="submit" style={{ marginLeft: 8, padding: '8px 12px' }}>Agregar</button>
      </form>

      <ul style={{ listStyle: 'none', padding: 0 }}>
        {items.map((item) => (
          <li key={item.id} style={{ display:'flex', alignItems:'center', gap:8, border:'1px solid #ddd', padding:8, marginBottom:8, borderRadius:8 }}>
            {editId === item.id ? (
              <>
                <input value={editNombre} onChange={(e) => setEditNombre(e.target.value)} style={{ padding: 6, flex: 1 }} />
                <button onClick={confirmEdit}>Guardar</button>
                <button onClick={cancelEdit} type="button">Cancelar</button>
              </>
            ) : (
              <>
                <span style={{ flex: 1 }}>{item.nombre}</span>
                <button onClick={() => startEdit(item)}>Editar</button>
                <button onClick={() => handleDelete(item.id)} style={{ color: 'crimson' }}>Eliminar</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
