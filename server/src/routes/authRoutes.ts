import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { loginSchema, registerSchema, syncRequestSchema } from '../schemas/syncSchema.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import {
  AuthError,
  createAccessToken,
  loginUser,
  registerUser,
} from '../services/authService.js';
import { mergeClientData } from '../services/syncService.js';
import { getSnapshot } from '../store/db.js';
import type { StudyDataSnapshot } from '../types.js';

export const authRouter = Router();
export const syncRouter = Router();

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.',
    },
  },
});

authRouter.post('/auth/register', authLimiter, (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.',
      },
    });
    return;
  }

  try {
    const result = registerUser(parsed.data.name, parsed.data.email, parsed.data.password);
    res.status(201).json({
      token: result.token,
      user: result.user,
      workspace: { id: result.workspace.id, name: result.workspace.name, role: result.role },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      return;
    }
    console.error('Register error:', err);
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Gagal membuat akun.' },
    });
  }
});

authRouter.post('/auth/login', authLimiter, (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Email atau password tidak valid.',
      },
    });
    return;
  }

  try {
    const result = loginUser(parsed.data.email, parsed.data.password);
    res.json({
      token: result.token,
      user: result.user,
      workspace: { id: result.workspace.id, name: result.workspace.name, role: result.role },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      return;
    }
    console.error('Login error:', err);
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Gagal masuk.' },
    });
  }
});

authRouter.get('/auth/me', requireAuth, (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth;
  if (!auth) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sesi tidak valid.' } });
    return;
  }
  const snapshot = getSnapshot(auth.workspace.id);
  res.json({
    user: auth.user,
    workspace: {
      id: auth.workspace.id,
      name: auth.workspace.name,
      role: auth.membership.role,
      revision: snapshot.revision,
      updatedAt: snapshot.updatedAt,
    },
    token: createAccessToken(auth.user.id),
  });
});

syncRouter.get('/sync', requireAuth, (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth;
  if (!auth) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sesi tidak valid.' } });
    return;
  }
  const snapshot = getSnapshot(auth.workspace.id);
  res.json({
    workspace: {
      id: auth.workspace.id,
      name: auth.workspace.name,
      role: auth.membership.role,
      revision: snapshot.revision,
      updatedAt: snapshot.updatedAt,
    },
    revision: snapshot.revision,
    updatedAt: snapshot.updatedAt,
    data: snapshot.data,
  });
});

syncRouter.post('/sync', requireAuth, (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth;
  if (!auth) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sesi tidak valid.' } });
    return;
  }

  const parsed = syncRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Data sinkronisasi tidak valid.',
      },
    });
    return;
  }

  try {
    const result = mergeClientData(auth.workspace.id, parsed.data.data as StudyDataSnapshot);
    res.json({
      workspace: {
        id: auth.workspace.id,
        name: auth.workspace.name,
        role: auth.membership.role,
        revision: result.snapshot.revision,
        updatedAt: result.snapshot.updatedAt,
      },
      revision: result.snapshot.revision,
      updatedAt: result.snapshot.updatedAt,
      changed: result.changed,
      data: result.snapshot.data,
    });
  } catch (err) {
    console.error('Sync error:', err);
    res.status(500).json({
      error: { code: 'SYNC_FAILED', message: 'Gagal menyinkronkan data.' },
    });
  }
});
