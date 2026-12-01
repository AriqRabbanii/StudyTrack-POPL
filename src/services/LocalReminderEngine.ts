import type { Course, LocalReminder, ReminderPreferences, Task } from '../types';

function parseHHmm(value: string, fallback: number): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return fallback;
  return Math.min(1439, Math.max(0, Number(match[1]) * 60 + Number(match[2])));
}

function daysBetween(dateIso: string, todayIso: string): number {
  const [y1, m1, d1] = dateIso.split('-').map(Number);
  const [y2, m2, d2] = todayIso.split('-').map(Number);
  if (!y1 || !y2) return 0;
  return Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86_400_000);
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function inQuietHours(minutes: number, start: string, end: string): boolean {
  const s = parseHHmm(start, 22 * 60);
  const e = parseHHmm(end, 6 * 60);
  if (s === e) return false;
  if (s < e) return minutes >= s && minutes < e;
  return minutes >= s || minutes < e;
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeLocalReminders(
  tasks: Task[],
  courses: Course[],
  todayMinutes: number,
  prefs: ReminderPreferences,
  now = new Date(),
): LocalReminder[] {
  if (!prefs.enabled) return [];
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (inQuietHours(minutes, prefs.quietStart, prefs.quietEnd)) return [];

  const today = toLocalIsoDate(now);
  const reminders: LocalReminder[] = [];
  const pending = tasks.filter((task) => !task.deletedAt && task.status !== 'selesai');

  for (const task of pending) {
    const diff = daysBetween(task.deadline, today);
    if (diff < 0 && diff >= -7) {
      reminders.push({
        key: `task-late:${task.id}:${task.deadline}:${today}`,
        title: '⏰ Tugas terlambat',
        body: `"${task.title}" sudah lewat ${Math.abs(diff)} hari. Segera selesaikan!`,
        url: '/tugas',
        tag: `task-late-${task.id}`,
      });
      continue;
    }
    const leadHours =
      task.priority === 'tinggi'
        ? prefs.taskLeadHours.tinggi
        : task.priority === 'sedang'
          ? prefs.taskLeadHours.sedang
          : prefs.taskLeadHours.rendah;
    const leadDays = Math.max(0, Math.ceil(leadHours / 24));
    if (diff >= 0 && diff <= leadDays) {
      const when = diff === 0 ? 'hari ini' : diff === 1 ? 'besok' : `dalam ${diff} hari`;
      reminders.push({
        key: `task-soon:${task.id}:${task.deadline}:${today}`,
        title: diff === 0 ? '📌 Deadline hari ini' : '📅 Deadline mendekat',
        body: `"${task.title}" jatuh tempo ${when} (prioritas ${task.priority}).`,
        url: '/tugas',
        tag: `task-soon-${task.id}`,
      });
    }
  }

  for (const course of courses.filter((item) => !item.deletedAt)) {
    if (course.day !== now.getDay()) continue;
    const diff = timeToMinutes(course.start) - minutes;
    if (diff > 0 && diff <= prefs.classLeadMinutes) {
      reminders.push({
        key: `course:${course.id}:${today}:${course.start}`,
        title: '🎓 Kuliah segera dimulai',
        body: `${course.name} pukul ${course.start}${course.room ? ` di ${course.room}` : ''} (${diff} menit lagi).`,
        url: '/jadwal',
        tag: `course-${course.id}`,
      });
    }
  }

  if (prefs.dailySummary) {
    const summaryMinutes = parseHHmm(prefs.dailySummaryTime, 19 * 60);
    if (minutes >= summaryMinutes && minutes < summaryMinutes + 60) {
      if (todayMinutes > 0 || pending.length > 0) {
        const goalText =
          todayMinutes >= prefs.dailyGoalMinutes
            ? 'Target belajar tercapai! 🎉'
            : `${Math.max(0, prefs.dailyGoalMinutes - todayMinutes)} menit lagi menuju target.`;
        reminders.push({
          key: `daily:${today}`,
          title: '📊 Ringkasan belajar hari ini',
          body: `${todayMinutes} menit belajar • ${pending.length} tugas belum selesai. ${goalText}`,
          url: '/progres',
          tag: 'daily-summary',
        });
      }
    }
  }

  return reminders;
}
