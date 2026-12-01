/* Konfigurasi runtime untuk deployment lintas-origin.
 *
 * - Development: biarkan kosong agar Vite proxy `/api` dan `/socket.io` dipakai.
 * - Produksi (mis. Vercel): isi `VITE_API_BASE_URL` dengan origin backend,
 *   contoh `https://studytrack-api.example.com` (tanpa `/api` dan tanpa slash akhir).
 */
const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const socketBase = (import.meta.env.VITE_SOCKET_URL ?? '').trim().replace(/\/+$/, '');

export const API_BASE_URL = apiBase;
export const SOCKET_URL = socketBase || apiBase;

export function apiUrl(path: string): string {
  if (!API_BASE_URL) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
