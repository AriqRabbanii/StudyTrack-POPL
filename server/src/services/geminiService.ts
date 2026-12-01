import { GoogleGenAI, type Content, type Part } from '@google/genai';
import { env } from '../config/env.js';
import type {
  ChatHistoryItem,
  PdfAttachmentPayload,
  StudyContextPayload,
} from '../schemas/chatSchema.js';
import { buildSystemInstruction } from './promptBuilder.js';

export class AIError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AIError';
  }
}

const FALLBACK_MODELS = [
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
];

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!env.isGeminiConfigured) {
    throw new AIError(
      503,
      'AI_NOT_CONFIGURED',
      'Layanan AI belum dikonfigurasi. Silakan isi GEMINI_API_KEY di file .env backend.',
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return cachedClient;
}

function getCandidateModels(): string[] {
  const candidates = [env.GEMINI_MODEL, ...FALLBACK_MODELS];
  return Array.from(new Set(candidates.filter(Boolean)));
}

function toGeminiContents(
  history: ChatHistoryItem[],
  currentMessage: string,
  attachment?: PdfAttachmentPayload,
): Content[] {
  const contents: Content[] = history.map((item) => ({
    role: item.role,
    parts: [{ text: item.text }],
  }));

  const currentParts: Part[] = [];
  if (attachment) {
    currentParts.push({
      inlineData: {
        mimeType: attachment.mimeType,
        data: attachment.data,
      },
    });
  }

  const textPrompt =
    currentMessage.trim() ||
    (attachment
      ? `Tolong analisis dan rangkum isi dokumen PDF "${attachment.name}" ini dengan jelas dan terstruktur.`
      : '');

  if (textPrompt) {
    currentParts.push({ text: textPrompt });
  }

  contents.push({
    role: 'user',
    parts: currentParts,
  });
  return contents;
}

function mapGeminiError(error: unknown, modelName = env.GEMINI_MODEL): AIError {
  if (error instanceof AIError) return error;

  const errObj = error as { status?: number; message?: string; code?: string } | undefined;
  const rawMessage = (errObj?.message ?? String(error)).toLowerCase();
  const status = errObj?.status;

  if (
    status === 429 ||
    rawMessage.includes('resource_exhausted') ||
    rawMessage.includes('quota') ||
    rawMessage.includes('rate limit')
  ) {
    return new AIError(
      429,
      'QUOTA_EXCEEDED',
      'Batas penggunaan (kuota/rate limit) Gemini API sedang tercapai. Silakan tunggu beberapa saat lalu coba lagi.',
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('api_key_invalid') ||
    rawMessage.includes('api key not valid') ||
    rawMessage.includes('permission_denied')
  ) {
    return new AIError(
      502,
      'INVALID_API_KEY',
      'Konfigurasi Gemini API Key tidak valid atau tidak memiliki izin akses model.',
    );
  }

  if (status === 404 || rawMessage.includes('not found') || rawMessage.includes('not_found')) {
    return new AIError(
      502,
      'MODEL_NOT_FOUND',
      `Model Gemini (${modelName}) tidak tersedia. Periksa kembali pengaturan GEMINI_MODEL.`,
    );
  }

  if (status === 503 || rawMessage.includes('unavailable') || rawMessage.includes('high demand')) {
    return new AIError(
      503,
      'MODEL_OVERLOADED',
      `Server model Gemini (${modelName}) sedang sibuk. Silakan coba lagi beberapa saat.`,
    );
  }

  if (rawMessage.includes('timeout') || rawMessage.includes('aborted')) {
    return new AIError(
      504,
      'REQUEST_TIMEOUT',
      'Permintaan ke layanan AI melebihi batas waktu. Silakan coba lagi.',
    );
  }

  return new AIError(
    502,
    'UPSTREAM_AI_ERROR',
    'Terjadi kendala saat menghubungi layanan Gemini AI. Silakan coba beberapa saat lagi.',
  );
}

function isRetryableWithFallback(err: AIError): boolean {
  return (
    err.code === 'MODEL_OVERLOADED' ||
    err.code === 'MODEL_NOT_FOUND' ||
    err.code === 'UPSTREAM_AI_ERROR' ||
    err.code === 'REQUEST_TIMEOUT'
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new AIError(504, 'REQUEST_TIMEOUT', 'Permintaan ke layanan AI melebihi batas waktu.'));
    }, ms);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateReply(
  message: string,
  history: ChatHistoryItem[],
  context?: StudyContextPayload,
  attachment?: PdfAttachmentPayload,
): Promise<string> {
  const ai = getClient();
  const systemInstruction = buildSystemInstruction(context);
  const contents = toGeminiContents(history, message, attachment);
  const models = getCandidateModels();

  let lastError: AIError | null = null;

  for (const model of models) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.7,
          },
        }),
        env.REQUEST_TIMEOUT_MS,
      );

      const text = response.text?.trim();
      if (!text) {
        throw new AIError(502, 'EMPTY_RESPONSE', 'AI tidak mengembalikan jawaban. Silakan coba lagi.');
      }
      return text;
    } catch (err) {
      const mapped = mapGeminiError(err, model);
      lastError = mapped;
      if (!isRetryableWithFallback(mapped)) {
        throw mapped;
      }
    }
  }

  throw lastError ?? new AIError(503, 'MODEL_OVERLOADED', 'Layanan AI sedang sibuk.');
}

export async function generateReplyStream(
  message: string,
  history: ChatHistoryItem[],
  context: StudyContextPayload | undefined,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  attachment?: PdfAttachmentPayload,
): Promise<string> {
  const ai = getClient();
  const systemInstruction = buildSystemInstruction(context);
  const contents = toGeminiContents(history, message, attachment);
  const models = getCandidateModels();

  let lastError: AIError | null = null;

  for (const model of models) {
    if (signal?.aborted) break;
    let emittedAnyChunk = false;

    try {
      const stream = await withTimeout(
        ai.models.generateContentStream({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.7,
          },
        }),
        env.REQUEST_TIMEOUT_MS,
      );

      let fullText = '';
      for await (const chunk of stream) {
        if (signal?.aborted) break;
        const chunkText = chunk.text ?? '';
        if (chunkText) {
          emittedAnyChunk = true;
          fullText += chunkText;
          onChunk(chunkText);
        }
      }

      if (!fullText.trim() && !signal?.aborted) {
        throw new AIError(502, 'EMPTY_RESPONSE', 'AI tidak mengembalikan jawaban. Silakan coba lagi.');
      }

      return fullText;
    } catch (err) {
      const mapped = mapGeminiError(err, model);
      lastError = mapped;
      if (emittedAnyChunk || !isRetryableWithFallback(mapped)) {
        throw mapped;
      }
    }
  }

  throw lastError ?? new AIError(503, 'MODEL_OVERLOADED', 'Layanan AI sedang sibuk.');
}
