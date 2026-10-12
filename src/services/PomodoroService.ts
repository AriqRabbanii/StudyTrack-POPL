import type { PomodoroSession } from '../types';
import { BaseService } from './BaseService';
import { seedSessions } from './seed';

export class PomodoroService extends BaseService<PomodoroSession> {
  constructor() {
    super('studytrack:sessions', seedSessions);
  }

  addSession(date: string, minutes: number, taskId: string | null): PomodoroSession {
    return this.add({ date, minutes, taskId });
  }

  getSessionsByDate(date: string): PomodoroSession[] {
    return this.getAll().filter((session) => session.date === date);
  }

  getMinutesByDate(date: string): number {
    return this.getSessionsByDate(date).reduce((sum, s) => sum + s.minutes, 0);
  }
}
