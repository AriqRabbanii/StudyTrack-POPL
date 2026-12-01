import { getDb, getSnapshot, saveDb } from '../store/db.js';
import type {
  Course,
  ReminderPreferences,
  StudyDataSnapshot,
  Task,
  WorkspaceSnapshot,
} from '../types.js';
import { countSubscriptions, sendPushToUser, type PushPayload } from './pushService.js';

export function defaultReminderPreferences(): ReminderPreferences {
  return {
    enabled: true,
    taskLeadHours: { tinggi: 48, sedang: 24, rendah: 12 },
    classLeadMinutes: 30,
    dailySummary: true,
    dailySummaryTime: '19:00',
    dailyGoalMinutes: 120,
    quietStart: '22:00',
    quietEnd: '06:00',
    timeZone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Jakarta',
    updatedAt: new Date().toISOString(),
  };
}

export function getReminderPreferences(userId: string): ReminderPreferences {
  const prefs = getDb().reminderPreferences[userId];
  return prefs ?? defaultReminderPreferences();
}

export function setReminderPreferences(
  userId: string,
  prefs: Omit<ReminderPreferences, 'updatedAt'>,
): ReminderPreferences {
  const next: ReminderPreferences = { ...prefs, updatedAt: new Date().toISOString() };
  const db = getDb();
  db.reminderPreferences[userId] = next;
  saveDb();
  return next;
}

interface LocalTime {
  date: string;
  minutes: number;
  weekday: number;
}

function parseHHmm(value: string, fallback: number): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return fallback;
  return Math.min(1439, Math.max(0, Number(match[1]) * 60 + Number(match[2])));
}

function localTime(now: Date, timeZone: string): LocalTime {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    });
  }
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));
  const weekdayNames: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = weekdayNames[get('weekday')] ?? new Date().getDay();
  return {
    date: `${year}-${month}-${day}`,
    minutes: hour * 60 + minute,
    weekday,
  };
}

function daysBetween(dateIso: string, todayIso: string): number {
  const [y1, m1, d1] = dateIso.split('-').map(Number);
  const [y2, m2, d2] = todayIso.split('-').map(Number);
  if (!y1 || !y2) return 0;
  return Math.round(
    (Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86_400_000,
  );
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

function pendingTasks(data: StudyDataSnapshot): Task[] {
  return data.tasks.filter((task) => !task.deletedAt && task.status !== 'selesai');
}

function activeCourses(data: StudyDataSnapshot): Course[] {
  return data.courses.filter((course) => !course.deletedAt);
}

interface ComputedReminder {
  key: string;
  payload: PushPayload;
}

export function computeReminders(
  snapshot: WorkspaceSnapshot,
  prefs: ReminderPreferences,
  now = new Date(),
): ComputedReminder[] {
  if (!prefs.enabled) return [];
  const lt = localTime(now, prefs.timeZone);
  if (inQuietHours(lt.minutes, prefs.quietStart, prefs.quietEnd)) return [];

  const reminders: ComputedReminder[] = [];
  const data = snapshot.data;

  for (const task of pendingTasks(data)) {
    const diff = daysBetween(task.deadline, lt.date);
    if (diff < 0) {
      if (diff < -7) continue;
      reminders.push({
        key: `task-late:${task.id}:${task.deadline}:${lt.date}`,
        payload: {
          title: '⏰ Tugas terlambat',
          body: `"${task.title}" sudah lewat ${Math.abs(diff)} hari. Segera selesaikan!`,
          url: '/tugas',
          tag: `task-late-${task.id}`,
        },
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
    if (diff <= leadDays) {
      const when =
        diff === 0 ? 'hari ini' : diff === 1 ? 'besok' : `dalam ${diff} hari`;
      reminders.push({
        key: `task-soon:${task.id}:${task.deadline}:${lt.date}`,
        payload: {
          title: diff === 0 ? '📌 Deadline hari ini' : '📅 Deadline mendekat',
          body: `"${task.title}" jatuh tempo ${when} (prioritas ${task.priority}).`,
          url: '/tugas',
          tag: `task-soon-${task.id}`,
        },
      });
    }
  }

  for (const course of activeCourses(data)) {
    if (course.day !== lt.weekday) continue;
    const start = timeToMinutes(course.start);
    const diff = start - lt.minutes;
    if (diff > 0 && diff <= prefs.classLeadMinutes) {
      reminders.push({
        key: `course:${course.id}:${lt.date}:${course.start}`,
        payload: {
          title: '🎓 Kuliah segera dimulai',
          body: `${course.name} pukul ${course.start}${course.room ? ` di ${course.room}` : ''} (${diff} menit lagi).`,
          url: '/jadwal',
          tag: `course-${course.id}`,
        },
      });
    }
  }

  if (prefs.dailySummary) {
    const summaryMinutes = parseHHmm(prefs.dailySummaryTime, 19 * 60);
    if (lt.minutes >= summaryMinutes && lt.minutes < summaryMinutes + 60) {
      const todayMinutes = data.sessions
        .filter((session) => !session.deletedAt && session.date === lt.date)
        .reduce((sum, session) => sum + session.minutes, 0);
      const pending = pendingTasks(data).length;
      if (todayMinutes > 0 || pending > 0) {
        const goalText =
          todayMinutes >= prefs.dailyGoalMinutes
            ? 'Target belajar tercapai! 🎉'
            : `${Math.max(0, prefs.dailyGoalMinutes - todayMinutes)} menit lagi menuju target.`;
        reminders.push({
          key: `daily:${lt.date}`,
          payload: {
            title: '📊 Ringkasan belajar hari ini',
            body: `${todayMinutes} menit belajar • ${pending} tugas belum selesai. ${goalText}`,
            url: '/progres',
            tag: 'daily-summary',
          },
        });
      }
    }
  }

  return reminders.slice(0, 6);
}

function pruneReminderLog(): void {
  const db = getDb();
  const cutoff = Date.now() - 14 * 86_400_000;
  let changed = false;
  for (const [key, sentAt] of Object.entries(db.reminderLog)) {
    const parsed = Date.parse(sentAt);
    if (Number.isNaN(parsed) || parsed < cutoff) {
      delete db.reminderLog[key];
      changed = true;
    }
  }
  if (changed) saveDb();
}

let sweepRunning = false;

export async function runReminderSweep(now = new Date()): Promise<void> {
  if (sweepRunning) return;
  sweepRunning = true;

  try {
    pruneReminderLog();
    const db = getDb();
    for (const user of db.users) {
      const prefs = getReminderPreferences(user.id);
      if (!prefs.enabled) continue;
      if (countSubscriptions(user.id) === 0) continue;

      const membership = db.memberships.find((item) => item.userId === user.id);
      if (!membership) continue;

      const snapshot = getSnapshot(membership.workspaceId);
      const reminders = computeReminders(snapshot, prefs, now);
      let sentThisRun = 0;

      for (const reminder of reminders) {
        if (sentThisRun >= 4) break;
        if (db.reminderLog[reminder.key]) continue;
        const sent = await sendPushToUser(user.id, reminder.payload);
        if (sent > 0) {
          db.reminderLog[reminder.key] = new Date().toISOString();
          sentThisRun += 1;
        }
      }

      if (sentThisRun > 0) saveDb();
    }
  } catch (err) {
    console.error(
      '[StudyTrack Reminder] Sweep gagal:',
      err instanceof Error ? err.message : err,
    );
  } finally {
    sweepRunning = false;
  }
}

export function startReminderScheduler(): void {
  setTimeout(() => {
    void runReminderSweep();
  }, 15_000);

  const interval = setInterval(() => {
    void runReminderSweep();
  }, 60_000);

  interval.unref();
}
