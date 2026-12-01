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

interface MoodleAssignment {
  id?: number;
  name?: string;
  duedate?: number;
}

interface MoodleCourse {
  id?: number;
  fullname?: string;
  shortname?: string;
  assignments?: MoodleAssignment[];
}

export const moodleAdapter: IntegrationAdapter = {
  id: 'moodle',
  name: 'Moodle LMS',
  category: 'lms',
  description:
    'Tarik daftar tugas (assignment) dan deadline dari Moodle melalui Web Services API. Memerlukan token Moodle.',
  docsUrl: 'https://docs.moodle.org/dev/Web_service_API_functions',
  fields: [
    {
      key: 'baseUrl',
      label: 'URL Moodle',
      type: 'url',
      required: true,
      placeholder: 'https://lms.kampus.ac.id',
      help: 'Alamat utama Moodle tanpa garis miring di akhir.',
    },
    {
      key: 'token',
      label: 'Web Service Token',
      type: 'password',
      required: true,
      placeholder: 'Token Moodle',
      help: 'Buat token di Site administration → Server → Web services → Manage tokens.',
    },
  ],
  async fetch(config: IntegrationConfig): Promise<IntegrationResult> {
    const baseUrl = (config.baseUrl ?? '').trim().replace(/\/+$/, '');
    const token = (config.token ?? '').trim();
    if (!baseUrl || !token) throw new Error('URL Moodle dan token wajib diisi.');

    const endpoint = `${baseUrl}/webservice/rest/server.php?wstoken=${encodeURIComponent(
      token,
    )}&wsfunction=mod_assign_get_assignments&moodlewsrestformat=json`;

    const response = await fetchWithTimeout(endpoint);
    if (!response.ok) {
      throw new Error(`Moodle menolak permintaan (HTTP ${response.status}). Periksa URL dan token.`);
    }
    const payload = (await response.json()) as
      | { courses?: MoodleCourse[]; exception?: string; errorcode?: string; message?: string }
      | MoodleCourse[];

    if (!Array.isArray(payload) && (payload.exception || payload.errorcode)) {
      throw new Error(payload.message ?? payload.exception ?? 'Moodle mengembalikan error.');
    }

    const courses = Array.isArray(payload) ? payload : payload.courses ?? [];
    const tasks: RemoteTask[] = [];
    const warnings: string[] = [];

    for (const course of courses) {
      for (const assignment of course.assignments ?? []) {
        if (!assignment.name || !assignment.duedate) continue;
        const due = new Date(assignment.duedate * 1000);
        if (Number.isNaN(due.getTime())) continue;
        tasks.push({
          externalId: `moodle:assignment:${assignment.id ?? `${course.id}-${assignment.name}`}`,
          title: assignment.name,
          courseName: course.fullname ?? course.shortname,
          deadline: toIsoDate(due),
          priority: priorityFor(due),
        });
      }
    }

    if (tasks.length === 0) {
      warnings.push('Tidak ada assignment dengan deadline yang ditemukan pada akun Moodle ini.');
    }

    return {
      courses: [],
      tasks: tasks.slice(0, 1000),
      fetchedAt: new Date().toISOString(),
      sourceLabel: `Moodle (${tasks.length} tugas)`,
      warnings,
    };
  },
};
