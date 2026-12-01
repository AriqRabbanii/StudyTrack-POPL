import { useCallback, useEffect, useRef, useState } from 'react';
import { pomodoroService } from '../services';
import { DATA_CHANGED_EVENT } from '../services/events';
import { pomodoroSettingsService } from '../services/PomodoroSettingsService';
import type { PomodoroMode, PomodoroSettings } from '../types';
import { toISODate } from '../utils/date';

const clamp = (value: number) => Math.min(120, Math.max(1, Math.round(value) || 1));

export function usePomodoro() {
  const [settings, setSettings] = useState<PomodoroSettings>(() => pomodoroSettingsService.get());
  const [mode, setMode] = useState<PomodoroMode>('fokus');
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(() => pomodoroSettingsService.get().focusMinutes * 60);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [todayMinutes, setTodayMinutes] = useState(() =>
    pomodoroService.getMinutesByDate(toISODate(new Date())),
  );
  const [todaySessions, setTodaySessions] = useState(
    () => pomodoroService.getSessionsByDate(toISODate(new Date())).length,
  );

  // Waktu target dalam ms. Sisa waktu dihitung dari selisih dengan waktu target
  // (bukan dari jumlah tick) supaya tetap akurat saat tab tidak aktif.
  const endRef = useRef<number | null>(null);

  const durationFor = useCallback(
    (target: PomodoroMode) =>
      (target === 'fokus' ? settings.focusMinutes : settings.breakMinutes) * 60,
    [settings],
  );

  const handleComplete = useCallback(() => {
    if (mode === 'fokus') {
      const today = toISODate(new Date());
      pomodoroService.addSession(today, settings.focusMinutes, taskId);
      setTodayMinutes(pomodoroService.getMinutesByDate(today));
      setTodaySessions(pomodoroService.getSessionsByDate(today).length);
    }
    const next: PomodoroMode = mode === 'fokus' ? 'istirahat' : 'fokus';
    const seconds = durationFor(next);
    endRef.current = Date.now() + seconds * 1000;
    setMode(next);
    setRemaining(seconds);
  }, [mode, settings.focusMinutes, taskId, durationFor]);

  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => {
      if (endRef.current === null) return;
      const left = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) handleComplete();
    }, 250);
    return () => window.clearInterval(id);
  }, [running, handleComplete]);

  useEffect(() => {
    if (!running) return undefined;
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    document.title = `${mm}:${ss} · ${mode === 'fokus' ? 'Fokus' : 'Istirahat'}`;
    return () => {
      document.title = 'StudyTrack';
    };
  }, [running, remaining, mode]);

  // Data dari cloud dapat berubah di perangkat lain; muat ulang statistik & pengaturan.
  useEffect(() => {
    const onCloudApplied = () => {
      const nextSettings = pomodoroSettingsService.get();
      const today = toISODate(new Date());
      setTodayMinutes(pomodoroService.getMinutesByDate(today));
      setTodaySessions(pomodoroService.getSessionsByDate(today).length);
      setSettings(nextSettings);
      if (!running) {
        setRemaining(
          (mode === 'fokus' ? nextSettings.focusMinutes : nextSettings.breakMinutes) * 60,
        );
      }
    };
    window.addEventListener(DATA_CHANGED_EVENT, onCloudApplied);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onCloudApplied);
  }, [mode, running]);

  const start = useCallback(() => {
    endRef.current = Date.now() + remaining * 1000;
    setRunning(true);
  }, [remaining]);

  const pause = useCallback(() => {
    endRef.current = null;
    setRunning(false);
  }, []);

  const reset = useCallback(() => {
    endRef.current = null;
    setRunning(false);
    setRemaining(durationFor(mode));
  }, [durationFor, mode]);

  const switchMode = useCallback(
    (next: PomodoroMode) => {
      endRef.current = null;
      setRunning(false);
      setMode(next);
      setRemaining(durationFor(next));
    },
    [durationFor],
  );

  const updateSettings = useCallback(
    (changes: Partial<PomodoroSettings>) => {
      const next: PomodoroSettings = pomodoroSettingsService.save({
        focusMinutes: clamp(changes.focusMinutes ?? settings.focusMinutes),
        breakMinutes: clamp(changes.breakMinutes ?? settings.breakMinutes),
      });
      setSettings(next);
      if (!running) {
        setRemaining((mode === 'fokus' ? next.focusMinutes : next.breakMinutes) * 60);
      }
    },
    [settings, running, mode],
  );

  return {
    mode,
    running,
    remaining,
    total: durationFor(mode),
    settings,
    taskId,
    todayMinutes,
    todaySessions,
    start,
    pause,
    reset,
    switchMode,
    setTaskId,
    updateSettings,
  };
}
