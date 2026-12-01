import { env } from '../config/env.js';

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\./,
  /^\[?::1\]?$/,
  /^169\.254\./,
];

export function assertRemoteUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('URL tidak valid. Gunakan URL lengkap yang diawali http:// atau https://.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Hanya URL http:// atau https:// yang didukung.');
  }
  if (PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(url.hostname))) {
    throw new Error('URL lokal/loopback tidak diizinkan untuk integrasi eksternal.');
  }
  return url;
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = env.REQUEST_TIMEOUT_MS,
): Promise<Response> {
  assertRemoteUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'StudyTrack/1.0 (calendar-lms-adapter)',
        Accept: '*/*',
        ...(init.headers ?? {}),
      },
    });
    assertRemoteUrl(response.url);
    return response;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Koneksi ke layanan eksternal melebihi batas waktu.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
