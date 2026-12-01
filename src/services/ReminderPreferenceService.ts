import type { ReminderPreferences } from '../types';
import { StorageService } from './StorageService';

const KEY = 'studytrack:reminder-prefs';

export function defaultReminderPreferences(): ReminderPreferences {
  const timeZone =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Jakarta';
  return {
    enabled: true,
    taskLeadHours: { tinggi: 48, sedang: 24, rendah: 12 },
    classLeadMinutes: 30,
    dailySummary: true,
    dailySummaryTime: '19:00',
    dailyGoalMinutes: 120,
    quietStart: '22:00',
    quietEnd: '06:00',
    timeZone,
    updatedAt: new Date().toISOString(),
  };
}

class ReminderPreferenceService {
  private readonly storage = new StorageService<ReminderPreferences>(KEY, defaultReminderPreferences());

  get(): ReminderPreferences {
    const value = this.storage.read();
    return {
      ...defaultReminderPreferences(),
      ...value,
      taskLeadHours: {
        ...defaultReminderPreferences().taskLeadHours,
        ...(value.taskLeadHours ?? {}),
      },
    };
  }

  save(prefs: Omit<ReminderPreferences, 'updatedAt'>): ReminderPreferences {
    const next: ReminderPreferences = { ...prefs, updatedAt: new Date().toISOString() };
    this.storage.write(next);
    return next;
  }

  replace(prefs: ReminderPreferences): ReminderPreferences {
    this.storage.write(prefs);
    return prefs;
  }
}

export const reminderPreferenceService = new ReminderPreferenceService();
