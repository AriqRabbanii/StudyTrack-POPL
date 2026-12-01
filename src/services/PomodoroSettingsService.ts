import type { PomodoroSettings } from '../types';
import { StorageService } from './StorageService';

const DEFAULT_SETTINGS: PomodoroSettings = { focusMinutes: 25, breakMinutes: 5 };

const storage = new StorageService<PomodoroSettings>(
  'studytrack:pomodoro-settings',
  DEFAULT_SETTINGS,
);

export class PomodoroSettingsService {
  get(): PomodoroSettings {
    return storage.read();
  }

  save(settings: PomodoroSettings): PomodoroSettings {
    const next: PomodoroSettings = {
      focusMinutes: settings.focusMinutes,
      breakMinutes: settings.breakMinutes,
      updatedAt: new Date().toISOString(),
    };
    storage.write(next);
    return next;
  }

  /** Dipakai oleh sinkronisasi cloud; tidak menstempel updatedAt baru. */
  replace(settings: PomodoroSettings | null): void {
    storage.write(settings ?? DEFAULT_SETTINGS);
  }

  getRaw(): PomodoroSettings | null {
    return storage.read();
  }
}

export const pomodoroSettingsService = new PomodoroSettingsService();
