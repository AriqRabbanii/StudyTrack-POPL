import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useCloudSync } from '../../hooks/useCloudSync';
import { useDataVersion } from '../../hooks/useDataVersion';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useReminderCenter } from '../../hooks/useReminderCenter';
import { pomodoroService, scheduleService, taskService } from '../../services';
import type { ReminderPreferences } from '../../types';
import SettingsView from './SettingsView';

type AuthMode = 'login' | 'register';

function toReminderForm(prefs: ReminderPreferences): Omit<ReminderPreferences, 'updatedAt'> {
  return {
    enabled: prefs.enabled,
    taskLeadHours: { ...prefs.taskLeadHours },
    classLeadMinutes: prefs.classLeadMinutes,
    dailySummary: prefs.dailySummary,
    dailySummaryTime: prefs.dailySummaryTime,
    dailyGoalMinutes: prefs.dailyGoalMinutes,
    quietStart: prefs.quietStart,
    quietEnd: prefs.quietEnd,
    timeZone: prefs.timeZone,
  };
}

export default function SettingsContainer() {
  const cloud = useCloudSync();
  const reminders = useReminderCenter();
  const pwa = usePwaInstall();
  const version = useDataVersion();

  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [form, setForm] = useState<Omit<ReminderPreferences, 'updatedAt'>>(() =>
    toReminderForm(reminders.prefs),
  );

  useEffect(() => {
    setForm(toReminderForm(reminders.prefs));
  }, [reminders.prefs]);

  const counts = {
    courses: scheduleService.getAll().length,
    tasks: taskService.getAll().length,
    sessions: pomodoroService.getAll().length,
    minutes: pomodoroService.getAll().reduce((sum, session) => sum + session.minutes, 0),
  };

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (authMode === 'register') {
        await cloud.register(name.trim(), email.trim(), password);
      } else {
        await cloud.login(email.trim(), password);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Autentikasi gagal.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSync = useCallback(async () => {
    setSyncBusy(true);
    try {
      await cloud.syncNow();
    } finally {
      setSyncBusy(false);
    }
  }, [cloud]);

  const handleSaveReminders = async () => {
    await reminders.savePrefs(form);
  };

  const updateForm = (patch: Partial<Omit<ReminderPreferences, 'updatedAt'>>) => {
    setForm((current) => ({ ...current, ...patch }));
  };

  const updateLeadHours = (key: 'tinggi' | 'sedang' | 'rendah', value: number) => {
    setForm((current) => ({
      ...current,
      taskLeadHours: { ...current.taskLeadHours, [key]: value },
    }));
  };

  return (
    <SettingsView
      cloud={cloud}
      reminders={reminders}
      pwa={pwa}
      counts={counts}
      version={version}
      authMode={authMode}
      name={name}
      email={email}
      password={password}
      authBusy={authBusy}
      authError={authError}
      syncBusy={syncBusy}
      form={form}
      onAuthModeChange={(mode) => {
        setAuthMode(mode);
        setAuthError(null);
      }}
      onNameChange={setName}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onAuthSubmit={handleAuth}
      onSync={handleSync}
      onLogout={cloud.logout}
      onFormChange={updateForm}
      onLeadHoursChange={updateLeadHours}
      onSaveReminders={handleSaveReminders}
    />
  );
}
