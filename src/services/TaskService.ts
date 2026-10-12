import type { Task, TaskStatus } from '../types';
import { toISODate } from '../utils/date';
import { BaseService } from './BaseService';
import { seedTasks } from './seed';

export class TaskService extends BaseService<Task> {
  constructor() {
    super('studytrack:tasks', seedTasks);
  }

  setStatus(id: string, status: TaskStatus): void {
    this.update(id, {
      status,
      completedAt: status === 'selesai' ? toISODate(new Date()) : null,
    });
  }

  getUpcoming(limit: number): Task[] {
    return this.getAll()
      .filter((task) => task.status !== 'selesai')
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, limit);
  }
}
