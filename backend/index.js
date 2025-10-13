// backend/index.js
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import 'dotenv/config';

import { verifyJWT, requireRoles } from './auth/middleware.js';

// Rutas
import authRoutes from './auth/routes.js';
import adminUsersRoutes from './admin/users.routes.js';
import tareasRoutes from './tareas/routes.js';
import lotesRoutes from './lotes/routes.js';
import siembrasRoutes from './siembras/routes.js';
import insumosRoutes from './inventario/insumos.routes.js';
import movimientosRoutes from './inventario/movimientos.routes.js';
import proveedoresRoutes from './inventario/proveedores.routes.js';
import incidenciasRoutes from './incidencias/routes.js'; // ⬅️ NUEVO

// Repositorio de ejemplo (items) que ya tenías
import * as repo from './repositories/items.repo.mysql.js';

const app = express();

// ========= CORS =========
const FRONTEND = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const EXTRA_ORIGINS = new Set([
  'http://127.0.0.1:5173',
  FRONTEND,
]);

app.use(
  cors({
    origin(origin, cb) {
      // Permite Postman/cURL (sin origin) y los orígenes del set
      if (!origin || EXTRA_ORIGINS.has(origin)) return cb(null, true);
      // En desarrollo puedes permitir todo; en producción limita a FRONTEND
      return cb(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({strict: false})); // solo JSON, 10kb máx
app.use(cookieParser());

// ========= Health =========
app.get('/api/health', (req, res) => {
  res.status(200).json({ ok: true, service: 'backend', time: new Date().toISOString() });
});

// ========= Auth =========
app.use('/api/auth', authRoutes);

// ========= Administración (solo ADMIN) =========
app.use('/api/admin/users', verifyJWT, requireRoles('ADMIN'), adminUsersRoutes);

// ========= Módulos =========
app.use('/api/tareas', tareasRoutes);
app.use('/api/lotes', lotesRoutes);
app.use('/api/siembras', siembrasRoutes);
app.use('/api/insumos', insumosRoutes);
app.use('/api/movimientos', movimientosRoutes);
app.use('/api/proveedores', proveedoresRoutes);

// ========= Incidencias (incluye SSE /stream) =========
app.use('/api/incidencias', incidenciasRoutes);

// ========= Items protegidos por rol (como ya tenías) =========
// READ: todos (cualquier rol autenticado)
app.get(
  '/api/items',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO', 'ADMINISTRATIVO', 'OPERARIO'),
  async (req, res, next) => {
    try {
      const rows = await repo.getAll();
      res.json({ ok: true, data: rows });
    } catch (err) {
      next(err);
    }
  }
);

// READ: uno (cualquier rol autenticado)
app.get(
  '/api/items/:id',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO', 'ADMINISTRATIVO', 'OPERARIO'),
  async (req, res, next) => {
    try {
      const row = await repo.getById(req.params.id);
      if (!row) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, data: row });
    } catch (err) {
      next(err);
    }
  }
);

// CREATE (solo ADMIN o ENCARGADO)
app.post(
  '/api/items',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO'),
  async (req, res, next) => {
    try {
      const { nombre } = req.body;
      if (!nombre || typeof nombre !== 'string' || !nombre.trim()) {
        return res.status(400).json({ ok: false, message: "El campo 'nombre' es obligatorio" });
      }
      const created = await repo.create(nombre);
      res.status(201).json({ ok: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// UPDATE (solo ADMIN o ENCARGADO)
app.put(
  '/api/items/:id',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO'),
  async (req, res, next) => {
    try {
      const { nombre } = req.body;
      if (!nombre || typeof nombre !== 'string' || !nombre.trim()) {
        return res.status(400).json({ ok: false, message: "El campo 'nombre' es obligatorio" });
      }
      const updated = await repo.update(req.params.id, nombre);
      if (!updated) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE (solo ADMIN o ENCARGADO)
app.delete(
  '/api/items/:id',
  verifyJWT,
  requireRoles('ADMIN', 'ENCARGADO'),
  async (req, res, next) => {
    try {
      const ok = await repo.remove(req.params.id);
      if (!ok) return res.status(404).json({ ok: false, message: 'No encontrado' });
      res.json({ ok: true, message: 'Item eliminado satisfactoriamente' });
    } catch (err) {
      next(err);
    }
  }
);

// ========= 404 =========
app.use((req, res) => {
  res.status(404).json({ ok: false, message: 'Ruta no encontrada' });
});

// ========= Manejo de errores =========
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ ok: false, message: err.message || 'Error interno' });
});

// ========= Arranque =========
const PORT = Number(process.env.PORT || 5000);
app.listen(PORT, () => console.log(`API corriendo en http://localhost:${PORT}`));

/*
// Si luego habilitas permisos finos, podrías usar:
// app.post('/api/items', verifyJWT, requirePerms('insumo:crud'), ... );
*/
