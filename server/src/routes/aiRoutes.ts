import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { chatRequestSchema } from '../schemas/chatSchema.js';
import { AIError, generateReply, generateReplyStream } from '../services/geminiService.js';

export const aiRouter = Router();

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Terlalu banyak permintaan dalam satu menit. Tunggu sebentar lalu coba lagi.',
    },
  },
});

aiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'studytrack-backend',
    timestamp: new Date().toISOString(),
  });
});

aiRouter.get('/ai/status', (_req: Request, res: Response) => {
  res.json({
    configured: env.isGeminiConfigured,
    provider: 'google-gemini',
    model: env.GEMINI_MODEL,
  });
});

aiRouter.post('/chat', chatLimiter, async (req: Request, res: Response) => {
  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Input tidak valid.',
      },
    });
    return;
  }

  try {
    const { message, history, context, attachment } = parsed.data;
    const reply = await generateReply(message, history, context, attachment);
    res.json({
      reply,
      model: env.GEMINI_MODEL,
    });
  } catch (err) {
    if (err instanceof AIError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
        },
      });
      return;
    }

    console.error('Unexpected /api/chat error');
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Terjadi kesalahan pada server.',
      },
    });
  }
});

aiRouter.post('/chat/stream', chatLimiter, async (req: Request, res: Response) => {
  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Input tidak valid.',
      },
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const abortController = new AbortController();
  req.on('close', () => {
    abortController.abort();
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const { message, history, context, attachment } = parsed.data;
    await generateReplyStream(
      message,
      history,
      context,
      (chunkText) => {
        sendEvent({ type: 'chunk', text: chunkText });
      },
      abortController.signal,
      attachment,
    );

    if (!abortController.signal.aborted) {
      sendEvent({ type: 'done', model: env.GEMINI_MODEL });
    }
  } catch (err) {
    const aiErr =
      err instanceof AIError
        ? err
        : new AIError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan saat memproses stream AI.');
    sendEvent({
      type: 'error',
      code: aiErr.code,
      message: aiErr.message,
    });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});
