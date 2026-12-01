import { useCallback, useEffect, useRef, useState } from 'react';
import { useCloudSync } from './useCloudSync';
import { pomodoroService, scheduleService, taskService } from '../services';
import { computeLocalReminders } from '../services/LocalReminderEngine';
import {
  notificationService,
  type NotificationStatus,
} from '../services/NotificationService';
import { reminderPreferenceService } from '../services/ReminderPreferenceService';
import type { ReminderPreferences } from '../types';
import { toISODate } from '../utils/date';
import { showBrowserNotification } from '../utils/notify';

const REMINDER_LOG_KEY = 'studytrack:local-reminder-log';

function readLog(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(REMINDER_LOG_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

function writeLog(log: Record<string, string>): void {
  try {
    localStorage.setItem(REMINDER_LOG_KEY, JSON.stringify(log));
  } catch {
    // abaikan
  }
}

function pruneLog(log: Record<string, string>): Record<string, string> {
  const cutoff = Date.now() - 7 * 86_400_000;
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(log)) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed) && parsed >= cutoff) next[key] = value;
  }
  return next;
}

const initialStatus: NotificationStatus = {
  supported: typeof window !== 'undefined' && 'Notification' in window,
  permission: typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  subscribed: false,
  pushConfigured: false,
  subscriptions: 0,
};

export function useReminderCenter() {
  const cloud = useCloudSync();
  const [prefs, setPrefs] = useState<ReminderPreferences>(() => reminderPreferenceService.get());
  const [status, setStatus] = useState<NotificationStatus>(initialStatus);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshStatus = useCallback(async () => {
    const next = await notificationService.fetchStatus();
    if (mountedRef.current) setStatus(next);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (cloud.user) {
        const [serverPrefs, nextStatus] = await Promise.all([
          notificationService.fetchPreferences(),
          notificationService.fetchStatus(),
        ]);
        if (serverPrefs) {
          reminderPreferenceService.replace(serverPrefs);
          if (mountedRef.current) setPrefs(serverPrefs);
        }
        if (mountedRef.current) setStatus(nextStatus);
      } else {
        reminderPreferenceService.save(reminderPreferenceService.get());
        const next = await notificationService.fetchStatus();
        if (mountedRef.current) setStatus(next);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan pengingat.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [cloud.user]);

  useEffect(() => {
    void load();
  }, [load]);

  const savePrefs = useCallback(
    async (patch: Partial<Omit<ReminderPreferences, 'updatedAt'>>) => {
      setError(null);
      setMessage(null);
      let saved = reminderPreferenceService.save({ ...prefs, ...patch });
      setPrefs(saved);
      if (cloud.user) {
        try {
          saved = await notificationService.savePreferences(saved);
          reminderPreferenceService.replace(saved);
          setPrefs(saved);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Gagal menyimpan preferensi ke cloud.');
          return;
        }
      }
      setMessage('Preferensi pengingat disimpan.');
    },
    [cloud.user, prefs],
  );

  const enablePush = useCallback(async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const next = await notificationService.subscribe();
      setStatus(next);
      setMessage('Notifikasi push aktif untuk perangkat ini.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan notifikasi push.');
    } finally {
      setBusy(false);
    }
  }, []);

  const disablePush = useCallback(async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const next = await notificationService.unsubscribe();
      setStatus(next);
      setMessage('Notifikasi push dimatikan untuk perangkat ini.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mematikan notifikasi push.');
    } finally {
      setBusy(false);
    }
  }, []);

  const sendTest = useCallback(async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (status.subscribed) {
        await notificationService.sendTest();
        setMessage('Notifikasi uji dikirim. Periksa notifikasi browser kamu.');
      } else {
        await notificationService.requestPermission();
        await refreshStatus();
        const shown = await showBrowserNotification('🔔 Notifikasi StudyTrack aktif', {
          body: 'Pengingat lokal akan muncul selama aplikasi terbuka.',
          tag: 'studytrack-test-local',
          url: '/pengaturan',
        });
        if (!shown) {
          throw new Error('Izin notifikasi belum diberikan.');
        }
        setMessage('Notifikasi lokal diuji. Aktifkan push untuk pengingat lintas perangkat.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim notifikasi uji.');
    } finally {
      setBusy(false);
    }
  }, [refreshStatus, status.subscribed]);

  // Pengingat lokal berjalan saat tab terbuka dan push belum aktif.
  useEffect(() => {
    if (!status.supported || status.permission !== 'granted') return undefined;
    if (status.subscribed && cloud.user) return undefined;

    let cancelled = false;

    const run = async () => {
      if (cancelled) return;
      const tasks = taskService.getAll();
      const courses = scheduleService.getAll();
      const todayMinutes = pomodoroService.getMinutesByDate(toISODate(new Date()));
      const reminders = computeLocalReminders(tasks, courses, todayMinutes, prefs);
      let log = pruneLog(readLog());
      let shownCount = 0;

      for (const reminder of reminders) {
        if (shownCount >= 3) break;
        if (log[reminder.key]) continue;
        const shown = await showBrowserNotification(reminder.title, {
          body: reminder.body,
          tag: reminder.tag,
          url: reminder.url,
        });
        if (shown) {
          log[reminder.key] = new Date().toISOString();
          shownCount += 1;
        }
      }

      if (shownCount > 0) {
        log = pruneLog(log);
        writeLog(log);
      }
    };

    const initial = window.setTimeout(() => {
      void run();
    }, 4000);
    const interval = window.setInterval(() => {
      void run();
    }, 60_000);

    return () => {
      cancelled = true;
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [cloud.user, prefs, status.permission, status.subscribed, status.supported]);

  return {
    prefs,
    status,
    loading,
    busy,
    message,
    error,
    cloudUser: cloud.user,
    savePrefs,
    enablePush,
    disablePush,
    sendTest,
    refreshStatus,
    clearFeedback: () => {
      setMessage(null);
      setError(null);
    },
  };
}
