import { createServer } from 'node:http';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { allowedOrigins, env } from './config/env.js';
import { aiRouter } from './routes/aiRoutes.js';
import { authRouter, syncRouter } from './routes/authRoutes.js';
import { integrationRouter } from './routes/integrationRoutes.js';
import { notificationRouter } from './routes/notificationRoutes.js';
import { roomRouter } from './routes/roomRoutes.js';
import { initPushService } from './services/pushService.js';
import { startReminderScheduler } from './services/reminderService.js';
import { attachSocketServer } from './services/socketServer.js';

const app = express();
app.set('trust proxy', 1);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
  }),
);

app.use(express.json({ limit: '10mb' }));

app.use('/api', aiRouter);
app.use('/api', authRouter);
app.use('/api', syncRouter);
app.use('/api', roomRouter);
app.use('/api', integrationRouter);
app.use('/api', notificationRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint tidak ditemukan.',
    },
  });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if ('type' in err && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Ukuran payload melebihi batas maksimum (10MB).',
      },
    });
    return;
  }

  console.error('Unhandled server error:', err.name);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Terjadi kesalahan internal pada server.',
    },
  });
});

const httpServer = createServer(app);

initPushService();
attachSocketServer(httpServer);
startReminderScheduler();

httpServer.listen(env.PORT, () => {
  console.log(
    `[StudyTrack Backend] Berjalan di http://localhost:${env.PORT} (${env.NODE_ENV}) | Gemini: ${
      env.isGeminiConfigured ? `Aktif (${env.GEMINI_MODEL})` : 'Belum dikonfigurasi'
    } | Cloud sync, study rooms, integrasi & push aktif`,
  );
});

function shutdown(signal: string): void {
  console.log(`[StudyTrack Backend] Menerima ${signal}, menutup server...`);
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
