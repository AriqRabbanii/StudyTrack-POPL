import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { decryptConfig, encryptConfig } from '../services/configEncryption.js';
import { applyIntegrationItems } from '../services/syncService.js';
import { getAdapter, listAdapters, publicAdapterMeta, validateConfig } from '../integrations/registry.js';
import { getDb, saveDb } from '../store/db.js';

export const integrationRouter = Router();

const previewLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Terlalu banyak permintaan integrasi. Tunggu satu menit lalu coba lagi.',
    },
  },
});

const configSchema = z.record(z.string().max(2000)).default({});

const previewSchema = z.object({
  provider: z.string().trim().min(1).max(60),
  config: configSchema,
});

const saveSchema = z.object({
  provider: z.string().trim().min(1).max(60),
  name: z.string().trim().max(80).optional().default(''),
  config: configSchema,
});

integrationRouter.get('/integrations/providers', (_req: Request, res: Response) => {
  res.json({ providers: listAdapters().map(publicAdapterMeta) });
});

integrationRouter.post(
  '/integrations/preview',
  previewLimiter,
  async (req: Request, res: Response) => {
    const parsed = previewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Data integrasi tidak valid.' },
      });
      return;
    }

    const adapter = getAdapter(parsed.data.provider);
    if (!adapter) {
      res.status(404).json({
        error: { code: 'PROVIDER_NOT_FOUND', message: 'Penyedia integrasi tidak dikenal.' },
      });
      return;
    }

    try {
      const config = validateConfig(adapter, parsed.data.config);
      const result = await adapter.fetch(config);
      res.json({
        provider: adapter.id,
        providerName: adapter.name,
        sourceLabel: result.sourceLabel,
        fetchedAt: result.fetchedAt,
        counts: { courses: result.courses.length, tasks: result.tasks.length },
        warnings: result.warnings,
        courses: result.courses.slice(0, 500),
        tasks: result.tasks.slice(0, 500),
      });
    } catch (err) {
      res.status(422).json({
        error: {
          code: 'INTEGRATION_FAILED',
          message: err instanceof Error ? err.message : 'Gagal mengambil data dari layanan eksternal.',
        },
      });
    }
  },
);

integrationRouter.get('/integrations', requireAuth, (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth;
  if (!auth) return;

  const records = getDb().integrations
    .filter((item) => item.workspaceId === auth.workspace.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((item) => {
      const adapter = getAdapter(item.provider);
      return {
        id: item.id,
        provider: item.provider,
        providerName: adapter?.name ?? item.provider,
        category: adapter?.category ?? 'calendar',
        name: item.name,
        createdAt: item.createdAt,
        lastSyncAt: item.lastSyncAt,
        lastStatus: item.lastStatus,
        lastMessage: item.lastMessage,
      };
    });

  res.json({ integrations: records });
});

integrationRouter.post('/integrations', requireAuth, async (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth;
  if (!auth) return;

  const parsed = saveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Data integrasi tidak valid.' },
    });
    return;
  }

  const adapter = getAdapter(parsed.data.provider);
  if (!adapter) {
    res.status(404).json({
      error: { code: 'PROVIDER_NOT_FOUND', message: 'Penyedia integrasi tidak dikenal.' },
    });
    return;
  }

  try {
    const config = validateConfig(adapter, parsed.data.config);
    const result = await adapter.fetch(config);
    const db = getDb();
    const record = {
      id: crypto.randomUUID(),
      workspaceId: auth.workspace.id,
      provider: adapter.id,
      name: parsed.data.name.trim() || result.sourceLabel,
      configEnc: encryptConfig(config),
      createdAt: new Date().toISOString(),
      lastSyncAt: new Date().toISOString(),
      lastStatus: 'ok' as const,
      lastMessage: `${result.courses.length} jadwal dan ${result.tasks.length} tugas tersedia.`,
    };
    db.integrations.push(record);
    saveDb();
    res.status(201).json({
      integration: {
        id: record.id,
        provider: record.provider,
        providerName: adapter.name,
        category: adapter.category,
        name: record.name,
        createdAt: record.createdAt,
        lastSyncAt: record.lastSyncAt,
        lastStatus: record.lastStatus,
        lastMessage: record.lastMessage,
      },
      preview: {
        counts: { courses: result.courses.length, tasks: result.tasks.length },
        warnings: result.warnings,
      },
    });
  } catch (err) {
    res.status(422).json({
      error: {
        code: 'INTEGRATION_FAILED',
        message: err instanceof Error ? err.message : 'Gagal memverifikasi integrasi.',
      },
    });
  }
});

integrationRouter.delete('/integrations/:id', requireAuth, (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth;
  if (!auth) return;

  const db = getDb();
  const index = db.integrations.findIndex(
    (item) => item.id === req.params.id && item.workspaceId === auth.workspace.id,
  );
  if (index < 0) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Integrasi tidak ditemukan.' },
    });
    return;
  }
  db.integrations.splice(index, 1);
  saveDb();
  res.json({ ok: true });
});

integrationRouter.post('/integrations/:id/sync', requireAuth, async (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth;
  if (!auth) return;

  const db = getDb();
  const record = db.integrations.find(
    (item) => item.id === req.params.id && item.workspaceId === auth.workspace.id,
  );
  if (!record) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Integrasi tidak ditemukan.' },
    });
    return;
  }

  const adapter = getAdapter(record.provider);
  if (!adapter) {
    res.status(422).json({
      error: { code: 'PROVIDER_NOT_FOUND', message: 'Penyedia integrasi tidak lagi tersedia.' },
    });
    return;
  }

  try {
    const config = decryptConfig(record.configEnc);
    const result = await adapter.fetch(config);
    const applied = applyIntegrationItems(
      auth.workspace.id,
      adapter.id,
      result.courses,
      result.tasks,
    );
    record.lastSyncAt = new Date().toISOString();
    record.lastStatus = 'ok';
    record.lastMessage = `${applied.coursesAdded + applied.coursesUpdated} jadwal, ${
      applied.tasksAdded + applied.tasksUpdated
    } tugas diperbarui.`;
    saveDb();

    res.json({
      ok: true,
      imported: {
        coursesAdded: applied.coursesAdded,
        coursesUpdated: applied.coursesUpdated,
        tasksAdded: applied.tasksAdded,
        tasksUpdated: applied.tasksUpdated,
      },
      warnings: result.warnings,
      revision: applied.snapshot.revision,
      updatedAt: applied.snapshot.updatedAt,
    });
  } catch (err) {
    record.lastSyncAt = new Date().toISOString();
    record.lastStatus = 'error';
    record.lastMessage = err instanceof Error ? err.message : 'Sinkronisasi gagal.';
    saveDb();
    res.status(422).json({
      error: {
        code: 'INTEGRATION_FAILED',
        message: record.lastMessage,
      },
    });
  }
});
