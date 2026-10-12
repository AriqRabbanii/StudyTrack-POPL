import { StorageService } from './StorageService';

function createId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/**
 * Kelas dasar untuk semua service data (CRUD sederhana di atas StorageService).
 * ScheduleService, TaskService, dan PomodoroService mewarisi kelas ini.
 */
export abstract class BaseService<T extends { id: string }> {
  protected readonly storage: StorageService<T[]>;

  constructor(key: string, seed: () => T[]) {
    this.storage = new StorageService<T[]>(key, []);
    if (!this.storage.has()) {
      this.storage.write(seed());
    }
  }

  getAll(): T[] {
    return this.storage.read();
  }

  add(input: Omit<T, 'id'>): T {
    const created = { ...input, id: createId() } as unknown as T;
    this.storage.write([...this.getAll(), created]);
    return created;
  }

  update(id: string, changes: Partial<Omit<T, 'id'>>): void {
    this.storage.write(
      this.getAll().map((item) =>
        item.id === id ? ({ ...item, ...changes } as unknown as T) : item,
      ),
    );
  }

  remove(id: string): void {
    this.storage.write(this.getAll().filter((item) => item.id !== id));
  }
}
