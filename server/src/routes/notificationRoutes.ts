import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import {
  countSubscriptions,
  getVapidPublicKey,
  removeSubscription,
  saveSubscription,
  sendPushToUser,
} from '../services/pushService.js';
import {
  getReminderPreferences,
  setReminderPreferences,
} from '../services/reminderService.js';

export const notificationRouter = Router();

const notifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan notifikasi.' },
  },
});

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(1).max(500),
    auth: z.string().min(1).max(200),
  }),
});

const prefsSchema = z.object({
  enabled: z.boolean(),
  taskLeadHours: z.object({
    tinggi: z.number().int().min(0).max(168),
    sedang: z.number().int().min(0).max(168),
    rendah: z.number().int().min(0).max(168),
  }),
  classLeadMinutes: z.number().int().min(0).max(180),
  dailySummary: z.boolean(),
  dailySummaryTime: z.string().regex(/^\d{2}:\d{2}$/),
  dailyGoalMinutes: z.number().int().min(0).max(1440),
  quietStart: z.string().regex(/^\d{2}:\d{2}$/),
  quietEnd: z.string().regex(/^\d{2}:\d{2}$/),
  timeZone: z.string().min(1).max(80),
});

function authUser(req: Request): AuthedRequest['auth'] {
  return (req as AuthedRequest).auth;
}

notificationRouter.get('/notifications/vapid-public-key', (_req: Request, res: Response) => {
  res.json({ publicKey: getVapidPublicKey() });
});

notificationRouter.get('/notifications/status', requireAuth, (req: Request, res: Response) => {
  const auth = authUser(req);
  if (!auth) return;
  res.json({
    configured: Boolean(getVapidPublicKey()),
    subscriptions: countSubscriptions(auth.user.id),
    preferences: getReminderPreferences(auth.user.id),
  });
});

notificationRouter.get('/notifications/preferences', requireAuth, (req: Request, res: Response) => {
  const auth = authUser(req);
  if (!auth) return;
  res.json({ preferences: getReminderPreferences(auth.user.id) });
});

notificationRouter.put(
  '/notifications/preferences',
  notifyLimiter,
  requireAuth,
  (req: Request, res: Response) => {
    const auth = authUser(req);
    if (!auth) return;
    const parsed = prefsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Preferensi pengingat tidak valid.',
        },
      });
      return;
    }
    const prefs = setReminderPreferences(auth.user.id, {
      ...parsed.data,
      quietStart: parsed.data.quietStart,
      quietEnd: parsed.data.quietEnd,
    });
    res.json({ preferences: prefs });
  },
);

notificationRouter.post(
  '/notifications/subscribe',
  notifyLimiter,
  requireAuth,
  (req: Request, res: Response) => {
    const auth = authUser(req);
    if (!auth) return;
    const parsed = subscriptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Data langganan push tidak valid.' },
      });
      return;
    }
    saveSubscription(auth.user.id, parsed.data, req.header('user-agent') ?? 'unknown');
    res.status(201).json({ ok: true, subscriptions: countSubscriptions(auth.user.id) });
  },
);

notificationRouter.post(
  '/notifications/unsubscribe',
  notifyLimiter,
  requireAuth,
  (req: Request, res: Response) => {
    const auth = authUser(req);
    if (!auth) return;
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (!endpoint) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Endpoint langganan wajib diisi.' },
      });
      return;
    }
    removeSubscription(auth.user.id, endpoint);
    res.json({ ok: true, subscriptions: countSubscriptions(auth.user.id) });
  },
);

notificationRouter.post(
  '/notifications/test',
  notifyLimiter,
  requireAuth,
  async (req: Request, res: Response) => {
    const auth = authUser(req);
    if (!auth) return;
    if (countSubscriptions(auth.user.id) === 0) {
      res.status(400).json({
        error: {
          code: 'NO_SUBSCRIPTION',
          message: 'Belum ada perangkat yang berlangganan notifikasi.',
        },
      });
      return;
    }

    const sent = await sendPushToUser(auth.user.id, {
      title: '🔔 Notifikasi StudyTrack aktif',
      body: 'Pengingat cerdas akan dikirim ke perangkat ini sesuai preferensimu.',
      url: '/pengaturan',
      tag: 'studytrack-test',
    });

    if (sent === 0) {
      res.status(502).json({
        error: {
          code: 'PUSH_FAILED',
          message: 'Push gagal dikirim. Coba hapus lalu daftarkan ulang perangkat ini.',
        },
      });
      return;
    }
    res.json({ ok: true, sent });
  },
);
