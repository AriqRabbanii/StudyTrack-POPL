import { fetchWithTimeout } from './http.js';
import type {
  IntegrationAdapter,
  IntegrationConfig,
  IntegrationResult,
  RemoteTask,
} from './types.js';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function priorityFor(due: Date): 'rendah' | 'sedang' | 'tinggi' {
  const days = Math.ceil((due.getTime() - Date.now()) / 86_400_000);
  if (days <= 3) return 'tinggi';
  if (days <= 7) return 'sedang';
  return 'rendah';
}

interface CanvasCourse {
  id?: number;
  name?: string;
  course_code?: string;
}

interface CanvasAssignment {
  id?: number;
  name?: string;
  due_at?: string | null;
  html_url?: string;
  description?: string | null;
}

export const canvasAdapter: IntegrationAdapter = {
  id: 'canvas',
  name: 'Canvas LMS',
  category: 'lms',
  description:
    'Impor tugas dan deadline dari Canvas LMS menggunakan personal access token. Mendukung banyak course sekaligus.',
  docsUrl: 'https://canvas.instructure.com/doc/api/',
  fields: [
    {
      key: 'baseUrl',
      label: 'URL Canvas',
      type: 'url',
      required: true,
      placeholder: 'https://kampus.instructure.com',
      help: 'Alamat instansi Canvas, tanpa /api/v1 di akhir.',
    },
    {
      key: 'token',
      label: 'Access Token',
      type: 'password',
      required: true,
      placeholder: 'Canvas access token',
      help: 'Buat token dari Account → Settings → Approved Integrations.',
    },
  ],
  async fetch(config: IntegrationConfig): Promise<IntegrationResult> {
    const baseUrl = (config.baseUrl ?? '').trim().replace(/\/+$/, '');
    const token = (config.token ?? '').trim();
    if (!baseUrl || !token) throw new Error('URL Canvas dan access token wajib diisi.');

    const headers = { Authorization: `Bearer ${token}` };
    const courseRes = await fetchWithTimeout(
      `${baseUrl}/api/v1/courses?enrollment_state=active&per_page=50`,
      { headers },
    );
    if (!courseRes.ok) {
      throw new Error(`Canvas menolak permintaan (HTTP ${courseRes.status}). Periksa token dan URL.`);
    }
    const courses = (await courseRes.json()) as CanvasCourse[];
    if (!Array.isArray(courses)) {
      throw new Error('Respons Canvas tidak valid.');
    }

    const tasks: RemoteTask[] = [];
    const warnings: string[] = [];

    for (const course of courses.slice(0, 30)) {
      if (!course.id || !course.name) continue;
      try {
        const res = await fetchWithTimeout(
          `${baseUrl}/api/v1/courses/${course.id}/assignments?per_page=100`,
          { headers },
        );
        if (!res.ok) {
          warnings.push(`Gagal mengambil tugas ${course.name} (HTTP ${res.status}).`);
          continue;
        }
        const assignments = (await res.json()) as CanvasAssignment[];
        if (!Array.isArray(assignments)) continue;
        for (const assignment of assignments) {
          if (!assignment.name || !assignment.due_at) continue;
          const due = new Date(assignment.due_at);
          if (Number.isNaN(due.getTime())) continue;
          tasks.push({
            externalId: `canvas:assignment:${assignment.id ?? `${course.id}-${assignment.name}`}`,
            title: assignment.name,
            courseName: course.name,
            deadline: toIsoDate(due),
            priority: priorityFor(due),
            description: assignment.html_url,
          });
        }
      } catch (err) {
        warnings.push(
          `Gagal mengambil tugas ${course.name}: ${
            err instanceof Error ? err.message : 'kesalahan tidak diketahui'
          }`,
        );
      }
    }

    if (tasks.length === 0) {
      warnings.push('Tidak ada assignment dengan deadline yang ditemukan pada akun Canvas ini.');
    }

    return {
      courses: [],
      tasks: tasks.slice(0, 1000),
      fetchedAt: new Date().toISOString(),
      sourceLabel: `Canvas (${tasks.length} tugas)`,
      warnings: warnings.slice(0, 6),
    };
  },
};
