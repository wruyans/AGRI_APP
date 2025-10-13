// frontend/src/pages/LoteHistorialPage.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../auth/AuthContext';

// libs de exportación
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export default function LoteHistorialPage() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const canView =
    hasRole('ADMIN') || hasRole('ENCARGADO') || hasRole('OPERARIO') || hasRole('ADMINISTRATIVO');

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = async () => {
    const r = await client.get(`/api/lotes/${id}/historial`);
    setData(r.data?.data || null);
  };

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch (e) {
        setError(e?.response?.data?.message || e.message);
      }
    })();
  }, [id]);

  const nice = (v) => (v ?? v === 0 ? String(v) : '—');

  const fileBase = useMemo(() => {
    const n = data?.lote?.nombre ? String(data.lote.nombre).replace(/[^\w.-]+/g, '_') : `lote_${id}`;
    return `Historial_${n}`;
  }, [data, id]);

  // ----------------- Exportar a PDF -----------------
  const exportPDF = () => {
    if (!data) return;
    const { lote, siembra_activa, ultima_siembra, resumen, tareas = [], incidencias = [], consumos = [] } = data;

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const marginX = 40;

    // Título
    doc.setFontSize(18);
    doc.text(`Historial del lote: ${lote?.nombre || id}`, marginX, 40);

    // Subtítulo
    doc.setFontSize(11);
    doc.text(
      `Ubicación: ${lote?.ubicacion || '—'}    Área: ${lote?.area_m2 != null ? `${lote.area_m2} m²` : '—'}`,
      marginX,
      60
    );

    const siembraActivaTxt = siembra_activa
      ? `${siembra_activa.cultivo}${siembra_activa.variedad ? ' · ' + siembra_activa.variedad : ''} — ${nice(
          siembra_activa.fecha_siembra
        )} → ${nice(siembra_activa.fecha_estimada_cosecha)}`
      : 'ninguna';
    const ultimaSiembraTxt = ultima_siembra
      ? `#${ultima_siembra.id_siembra} — ${nice(ultima_siembra.fecha_siembra)}${
          ultima_siembra.fecha_cosecha_real ? ' → ' + nice(ultima_siembra.fecha_cosecha_real) : ''
        }`
      : '—';

    autoTable(doc, {
      startY: 80,
      head: [['Detalle', 'Valor']],
      body: [
        ['Siembra activa', siembraActivaTxt],
        ['Última siembra', ultimaSiembraTxt],
      ],
      styles: { fontSize: 10 },
      headStyles: { fillColor: [245, 245, 245], textColor: 20 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 150 } },
      theme: 'grid',
      margin: { left: marginX, right: marginX },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 16,
      head: [['Métrica', 'Valor']],
      body: [
        ['Tareas', nice(resumen?.tareas || 0)],
        ['Incidencias', nice(resumen?.incidencias || 0)],
        ['Registros de consumo', nice(resumen?.consumos_registros || 0)],
      ],
      styles: { fontSize: 10 },
      headStyles: { fillColor: [245, 245, 245], textColor: 20 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 180 } },
      theme: 'grid',
      margin: { left: marginX, right: marginX },
    });

    if (tareas.length) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 18,
        head: [['Fecha', 'Tipo', 'Título', 'Estado']],
        body: tareas.map((t) => [nice(t.fecha), nice(t.tipo), nice(t.titulo), nice(t.estado)]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [230, 243, 255], textColor: 20 },
        theme: 'grid',
        margin: { left: marginX, right: marginX },
      });
    }

    if (incidencias.length) {
      autoTable(doc, {
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + 18 : 120,
        head: [['Fecha', 'Tipo', 'Severidad', 'Descripción']],
        body: incidencias.map((i) => [nice(i.fecha), nice(i.tipo), nice(i.severidad), nice(i.descripcion)]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [255, 236, 230], textColor: 20 },
        theme: 'grid',
        margin: { left: marginX, right: marginX },
        columnStyles: { 3: { cellWidth: 260 } },
      });
    }

    if (consumos.length) {
      autoTable(doc, {
        startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + 18 : 120,
        head: [['Fecha', 'Insumo', 'Cantidad', 'Costo total']],
        body: consumos.map((m) => [
          nice(m.fecha),
          nice(m.insumo),
          nice(m.cantidad),
          m.costo_total != null ? Number(m.costo_total).toFixed(2) : '—',
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [237, 237, 237], textColor: 20 },
        theme: 'grid',
        margin: { left: marginX, right: marginX },
      });
    }

    doc.save(`${fileBase}.pdf`);
  };

  // ----------------- Exportar a Excel -----------------
  const exportExcel = () => {
    if (!data) return;
    const { lote, siembra_activa, ultima_siembra, resumen, tareas = [], incidencias = [], consumos = [] } = data;

    const wb = XLSX.utils.book_new();

    // Info
    const infoArr = [
      ['Lote', lote?.nombre || id],
      ['Ubicación', lote?.ubicacion || '—'],
      ['Área (m²)', lote?.area_m2 != null ? lote.area_m2 : '—'],
      [
        'Siembra activa',
        siembra_activa
          ? `${siembra_activa.cultivo}${siembra_activa.variedad ? ' · ' + siembra_activa.variedad : ''} — ${
              siembra_activa.fecha_siembra
            } → ${siembra_activa.fecha_estimada_cosecha || '—'}`
          : 'ninguna',
      ],
      [
        'Última siembra',
        ultima_siembra
          ? `#${ultima_siembra.id_siembra} — ${ultima_siembra.fecha_siembra}${
              ultima_siembra.fecha_cosecha_real ? ' → ' + ultima_siembra.fecha_cosecha_real : ''
            }`
          : '—',
      ],
    ];
    const wsInfo = XLSX.utils.aoa_to_sheet(infoArr);
    XLSX.utils.book_append_sheet(wb, wsInfo, 'Info');

    // Resumen
    const wsResumen = XLSX.utils.json_to_sheet([
      {
        Tareas: resumen?.tareas || 0,
        Incidencias: resumen?.incidencias || 0,
        'Consumos (registros)': resumen?.consumos_registros || 0,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

    // Tareas
    const wsTareas = XLSX.utils.json_to_sheet(
      tareas.map((t) => ({
        Fecha: t.fecha,
        Tipo: t.tipo,
        Título: t.titulo,
        Estado: t.estado,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsTareas, 'Tareas');

    // Incidencias
    const wsInc = XLSX.utils.json_to_sheet(
      incidencias.map((i) => ({
        Fecha: i.fecha,
        Tipo: i.tipo,
        Severidad: i.severidad,
        Descripción: i.descripcion,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsInc, 'Incidencias');

    // Consumos
    const wsCons = XLSX.utils.json_to_sheet(
      consumos.map((m) => ({
        Fecha: m.fecha,
        Insumo: m.insumo,
        Cantidad: m.cantidad,
        'Costo total': m.costo_total != null ? Number(m.costo_total) : null,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsCons, 'Consumos');

    XLSX.writeFile(wb, `${fileBase}.xlsx`);
  };

  // ----------------- UI -----------------
  if (!canView) return <div>No autorizado</div>;
  if (error) return <div style={{ color: 'crimson' }}>Error: {error}</div>;
  if (!data) return <div>Cargando…</div>;

  const { lote, siembra_activa, ultima_siembra, resumen, tareas, incidencias, consumos } = data;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="mb-4 flex items-center gap-3">
        <Link to="/lotes/seguimiento" className="text-slate-600 hover:text-slate-800">
          ← Volver
        </Link>

        <div className="ml-auto flex gap-2">
          <button
            onClick={exportPDF}
            className="px-3 py-2 rounded-md bg-rose-600 text-white hover:bg-rose-700 text-sm"
          >
            Exportar PDF
          </button>
          <button
            onClick={exportExcel}
            className="px-3 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 text-sm"
          >
            Exportar Excel
          </button>
        </div>
      </div>

      <h1 className="text-2xl font-semibold mb-1">Historial del lote: {lote.nombre}</h1>
      <p className="text-slate-600 mb-4">
        Ubicación: <b>{lote.ubicacion || '—'}</b> · Área: <b>{lote.area_m2 != null ? `${lote.area_m2} m²` : '—'}</b>
      </p>

      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <div className="text-slate-500 text-sm">Siembra activa</div>
            <div className="mt-1">
              {siembra_activa ? (
                <>
                  {siembra_activa.cultivo}
                  {siembra_activa.variedad ? ` · ${siembra_activa.variedad}` : ''} — {siembra_activa.fecha_siembra} →{' '}
                  {siembra_activa.fecha_estimada_cosecha || '—'}
                </>
              ) : (
                <em className="text-slate-400">ninguna</em>
              )}
            </div>
          </div>
          <div>
            <div className="text-slate-500 text-sm">Última siembra</div>
            <div className="mt-1">
              {ultima_siembra ? (
                <>
                  #{ultima_siembra.id_siembra} — {ultima_siembra.fecha_siembra}
                  {ultima_siembra.fecha_cosecha_real ? ` → ${ultima_siembra.fecha_cosecha_real}` : ''}
                </>
              ) : (
                <em className="text-slate-400">—</em>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 text-sm">Tareas</div>
          <div className="text-xl font-semibold">{resumen?.tareas || 0}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 text-sm">Incidencias</div>
          <div className="text-xl font-semibold">{resumen?.incidencias || 0}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 text-sm">Registros de consumo</div>
          <div className="text-xl font-semibold">{resumen?.consumos_registros || 0}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 p-4">
          <h3 className="font-medium mb-3">Tareas</h3>
          {tareas?.length ? (
            <ul className="space-y-2 text-sm">
              {tareas.map((t) => (
                <li key={t.id_tarea} className="border border-slate-200 rounded-md p-2">
                  <div className="text-slate-500">{t.fecha}</div>
                  <div>
                    <span className="font-medium">[{t.tipo}]</span> {t.titulo}{' '}
                    {t.estado ? <span className="text-slate-500">· {t.estado}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-slate-400">—</div>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-4">
          <h3 className="font-medium mb-3">Incidencias</h3>
          {incidencias?.length ? (
            <ul className="space-y-2 text-sm">
              {incidencias.map((i) => (
                <li key={i.id_incidencia} className="border border-slate-200 rounded-md p-2">
                  <div className="text-slate-500">{i.fecha}</div>
                  <div className="font-medium">
                    {i.tipo || 'Incidencia'} {i.severidad ? <span>({i.severidad})</span> : null}
                  </div>
                  <div className="text-slate-700 whitespace-pre-wrap">{i.descripcion}</div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-slate-400">—</div>
          )}
        </section>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-4 mt-6">
        <h3 className="font-medium mb-3">Consumos (SAL_CONSUMO)</h3>
        {consumos?.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2 pr-4">Fecha</th>
                  <th className="py-2 pr-4">Insumo</th>
                  <th className="py-2 pr-4">Cantidad</th>
                  <th className="py-2 pr-4">Costo total</th>
                </tr>
              </thead>
              <tbody>
                {consumos.map((m) => (
                  <tr key={m.id_movimiento} className="border-t border-slate-200">
                    <td className="py-2 pr-4">{m.fecha}</td>
                    <td className="py-2 pr-4">{m.insumo}</td>
                    <td className="py-2 pr-4">{m.cantidad}</td>
                    <td className="py-2 pr-4">
                      {m.costo_total != null ? Number(m.costo_total).toFixed(2) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-slate-400">—</div>
        )}
      </section>
    </div>
  );
}
