
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import db from './config/database.js';
import multer from "multer";
import masterRoutes from './routes/masterRoutes.js';
import harvestRoutes from './routes/harvestRoutes.js';
import maintenanceRoutes from './routes/maintenanceRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import ispoDocumentRoutes from "./routes/ispoDocumentRoutes.js";
import harvestCostRoutes from './routes/harvestCostRoutes.js';
import authMiddleware from './middleware/authMiddleware.js';

const app = express();
const port = Number(process.env.PORT || 4000);

// =====================================================
// MIDDLEWARE
// =====================================================

const clientOrigin = process.env.CLIENT_ORIGIN;

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      if (clientOrigin && origin === clientOrigin) {
        return callback(null, true);
      }

      if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
  })
);

app.use(express.json({ limit: '2mb' }));

// =====================================================
// HEALTH CHECK
// =====================================================

app.get('/api/health', async (_req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;

    res.json({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    console.error('Database health check failed:', error);

    res.status(503).json({
      status: 'error',
      database: 'disconnected',
    });
  }
});

app.use('/api', authMiddleware);

// =====================================================
// API ROUTES
// =====================================================

app.use('/api', masterRoutes);
app.use('/api/harvest-records', harvestRoutes);
app.use('/api/maintenance-records', maintenanceRoutes);
app.use('/api', reportRoutes);
app.use("/api/ispo-documents", ispoDocumentRoutes);
app.use('/api/harvest-costs', harvestCostRoutes);

// =====================================================
// 404 HANDLER
// =====================================================

app.use((req, res) => {
  res.status(404).json({
    message: `Endpoint tidak ditemukan: ${req.method} ${req.path}`,
  });
});



// =====================================================
// GLOBAL ERROR HANDLER
// =====================================================

app.use((error, _req, res, _next) => {
  console.error('Server error:', error);

  // Error Multer
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message:
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Ukuran file maksimal 10 MB.'
          : error.message,
    });
  }

  // Error validasi file
  if (
    error.message === 'Format file harus PDF, JPG, atau PNG.' ||
    error.message === 'Ukuran file maksimal 10 MB.'
  ) {
    return res.status(400).json({
      message: error.message,
    });
  }

  // Error Prisma
  if (error.code === 'P2002') {
    return res.status(409).json({
      message: 'Data sudah terdaftar atau terjadi duplikasi.',
    });
  }

  if (error.code === 'P2003') {
    return res.status(409).json({
      message: 'Data tidak dapat dihapus karena masih digunakan.',
    });
  }

  if (error.code === 'P2025') {
    return res.status(404).json({
      message: 'Data yang diminta tidak ditemukan.',
    });
  }

  return res.status(500).json({
    message: 'Terjadi kesalahan pada server.',
  });
});

// =====================================================
// SERVER
// =====================================================


export default app;

if (!process.env.VERCEL) {
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Panen API berjalan di http://localhost:${port}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} diterima. Menutup server...`);

    server.close(async () => {
      await db.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}