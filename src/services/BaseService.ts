import { emitDataChanged, emitLocalChange } from './events';
import { StorageService } from './StorageService';

function createId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const LEGACY_DATE = '1970-01-01T00:00:00.000Z';

/**
 * Kelas dasar untuk semua service data (CRUD sederhana di atas StorageService).
 * ScheduleService, TaskService, dan PomodoroService mewarisi kelas ini.
 *
 * Sejak fitur Hybrid Storage, setiap perubahan diberi `updatedAt` dan setiap
 * penghapusan disimpan sebagai tombstone (`deletedAt`) agar sinkronisasi
 * multi-device bisa menyelesaikan konflik secara last-write-wins.
 */
export abstract class BaseService<T extends { id: string; updatedAt?: string; deletedAt?: string | null }> {
  protected readonly storage: StorageService<T[]>;
  private readonly scope: string;

  constructor(key: string, seed: () => T[]) {
    this.storage = new StorageService<T[]>(key, []);
    this.scope = key;
    if (!this.storage.has()) {
      this.storage.write(seed().map((item) => this.stamp(item)));
    } else {
      const normalized = this.getAllRaw().map((item) =>
        item.updatedAt ? item : { ...item, updatedAt: LEGACY_DATE },
      );
      this.storage.write(normalized);
    }
  }

  private stamp(item: T): T {
    return {
      ...item,
      updatedAt: item.updatedAt ?? new Date().toISOString(),
      deletedAt: item.deletedAt ?? null,
    };
  }

  /** Semua data aktif (tombstone tidak ditampilkan). */
  getAll(): T[] {
    return this.getAllRaw().filter((item) => !item.deletedAt);
  }

  /** Semua data termasuk tombstone, dipakai oleh mesin sinkronisasi. */
  getAllRaw(): T[] {
    return this.storage.read();
  }

  add(input: Omit<T, 'id'>): T {
    const created = {
      ...input,
      id: createId(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    } as unknown as T;
    this.storage.write([...this.getAllRaw(), created]);
    emitLocalChange(this.scope);
    return created;
  }

  /** Menambahkan banyak data sekaligus (dipakai oleh impor kalender/LMS). */
  addMany(inputs: Omit<T, 'id'>[]): T[] {
    const now = new Date().toISOString();
    const created = inputs.map(
      (input) =>
        ({
          ...input,
          id: createId() + Math.random().toString(36).slice(2, 6),
          updatedAt: now,
          deletedAt: null,
        }) as unknown as T,
    );
    this.storage.write([...this.getAllRaw(), ...created]);
    emitLocalChange(this.scope);
    return created;
  }

  update(id: string, changes: Partial<Omit<T, 'id'>>): void {
    this.storage.write(
      this.getAllRaw().map((item) =>
        item.id === id
          ? ({
              ...item,
              ...changes,
              updatedAt: new Date().toISOString(),
            } as unknown as T)
          : item,
      ),
    );
    emitLocalChange(this.scope);
  }

  remove(id: string): void {
    const now = new Date().toISOString();
    this.storage.write(
      this.getAllRaw().map((item) =>
        item.id === id
          ? ({ ...item, deletedAt: now, updatedAt: now } as unknown as T)
          : item,
      ),
    );
    emitLocalChange(this.scope);
  }

  /** Mengganti seluruh isi penyimpanan (hasil merge cloud). */
  replaceAll(items: T[], silent = false): void {
    this.storage.write(
      items.map((item) => ({
        ...item,
        updatedAt: item.updatedAt ?? LEGACY_DATE,
        deletedAt: item.deletedAt ?? null,
      })),
    );
    if (!silent) emitDataChanged(this.scope);
  }
}
