import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from server/.env first, then root .env as fallback
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const envSchema = z.object({
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z.string().trim().optional().default('http://localhost:5173'),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(5000).max(120000).default(30000),
  AUTH_SECRET: z.string().trim().optional().default(''),
  VAPID_PUBLIC_KEY: z.string().trim().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().trim().optional().default(''),
  VAPID_SUBJECT: z.string().trim().optional().default('mailto:admin@studytrack.local'),
  DATA_DIR: z.string().trim().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isGeminiConfigured: parsed.data.GEMINI_API_KEY.length > 0,
};

export const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);
