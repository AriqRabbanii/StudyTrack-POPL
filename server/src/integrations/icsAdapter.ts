import { fetchWithTimeout } from './http.js';
import { parseIcs } from './icsParser.js';
import type {
  IntegrationAdapter,
  IntegrationConfig,
  IntegrationResult,
  RemoteCourse,
  RemoteTask,
} from './types.js';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function hhmm(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const icsAdapter: IntegrationAdapter = {
  id: 'ics',
  name: 'Kalender iCal / ICS',
  category: 'calendar',
  description:
    'Hubungkan Google Calendar, Outlook, Apple Calendar, atau kalender kampus melalui URL berlangganan iCal (.ics).',
  docsUrl: 'https://support.google.com/calendar/answer/37648',
  fields: [
    {
      key: 'feedUrl',
      label: 'URL iCal (.ics)',
      type: 'url',
      required: true,
      placeholder: 'https://calendar.google.com/calendar/ical/.../basic.ics',
      help: 'Gunakan alamat rahasia iCal dari pengaturan kalender (bukan URL halaman biasa).',
    },
    {
      key: 'prefix',
      label: 'Label sumber (opsional)',
      type: 'text',
      required: false,
      placeholder: 'Google Calendar',
      help: 'Ditampilkan sebagai asal data pada jadwal dan tugas.',
    },
  ],
  async fetch(config: IntegrationConfig): Promise<IntegrationResult> {
    const feedUrl = (config.feedUrl ?? '').trim();
    if (!feedUrl) throw new Error('URL iCal wajib diisi.');

    const response = await fetchWithTimeout(feedUrl, {
      headers: { Accept: 'text/calendar, text/plain, */*' },
    });
    if (!response.ok) {
      throw new Error(`Gagal mengambil kalender (HTTP ${response.status}). Pastikan URL iCal dapat diakses publik.`);
    }
    const raw = await response.text();
    if (!raw.toUpperCase().includes('BEGIN:VCALENDAR')) {
      throw new Error('Konten bukan file iCalendar yang valid.');
    }

    const events = parseIcs(raw);
    const courses: RemoteCourse[] = [];
    const tasks: RemoteTask[] = [];
    const warnings: string[] = [];
    const source = (config.prefix ?? '').trim() || 'Kalender Eksternal';

    for (const event of events.slice(0, 2000)) {
      const isWeekly = event.rrule?.FREQ === 'WEEKLY';
      if (isWeekly || event.rrule?.FREQ === 'DAILY' || event.rrule?.FREQ === 'WEEKDAYS') {
        courses.push({
          externalId: `${source}:${event.uid}`,
          name: event.summary,
          day: event.start.getDay() as RemoteCourse['day'],
          start: hhmm(event.start),
          end: hhmm(event.end),
          room: event.location,
        });
        if (event.rrule?.FREQ !== 'WEEKLY') {
          warnings.push(
            `"${event.summary}" berulang dengan pola ${event.rrule?.FREQ}; hanya kemunculan pertama yang dipetakan ke jadwal mingguan.`,
          );
        }
      } else {
        tasks.push({
          externalId: `${source}:${event.uid}`,
          title: event.summary,
          courseName: source,
          deadline: toIsoDate(event.start),
          priority: 'rendah',
          description: event.location ? `Lokasi: ${event.location}` : undefined,
        });
      }
    }

    if (courses.length === 0 && tasks.length === 0) {
      throw new Error('Kalender tidak berisi event yang bisa diimpor.');
    }

    return {
      courses,
      tasks,
      fetchedAt: new Date().toISOString(),
      sourceLabel: `${source} (${courses.length} jadwal, ${tasks.length} agenda)`,
      warnings: warnings.slice(0, 5),
    };
  },
};
