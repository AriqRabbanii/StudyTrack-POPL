import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { createRoom, getRoom, listRooms } from '../services/roomManager.js';

export const roomRouter = Router();

const roomLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan ruang belajar.' },
  },
});

const createRoomSchema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  host: z.object({
    id: z.string().trim().min(4).max(120),
    name: z.string().trim().min(1).max(40),
  }),
  settings: z
    .object({
      focusMinutes: z.number().int().min(1).max(120).optional(),
      breakMinutes: z.number().int().min(1).max(120).optional(),
    })
    .optional(),
});

roomRouter.get('/rooms', roomLimiter, (_req: Request, res: Response) => {
  res.json({ rooms: listRooms() });
});

roomRouter.get('/rooms/:code', roomLimiter, (req: Request, res: Response) => {
  const room = getRoom(req.params.code ?? '');
  if (!room) {
    res.status(404).json({
      error: { code: 'ROOM_NOT_FOUND', message: 'Ruang belajar tidak ditemukan atau sudah berakhir.' },
    });
    return;
  }
  res.json({ room });
});

roomRouter.post('/rooms', roomLimiter, (req: Request, res: Response) => {
  const parsed = createRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Data ruang tidak valid.',
      },
    });
    return;
  }

  try {
    const room = createRoom(parsed.data.name, parsed.data.host, parsed.data.settings);
    res.status(201).json({ room });
  } catch (err) {
    res.status(503).json({
      error: {
        code: 'ROOM_CAPACITY',
        message: err instanceof Error ? err.message : 'Gagal membuat ruang belajar.',
      },
    });
  }
});
