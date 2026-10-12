/**
 * Pembungkus localStorage. Semua akses penyimpanan lewat class ini,
 * sehingga komponen tidak pernah menyentuh localStorage secara langsung.
 */
export class StorageService<T> {
  constructor(
    private readonly key: string,
    private readonly fallback: T,
  ) {}

  has(): boolean {
    try {
      return localStorage.getItem(this.key) !== null;
    } catch {
      return false;
    }
  }

  read(): T {
    try {
      const raw = localStorage.getItem(this.key);
      return raw === null ? this.fallback : (JSON.parse(raw) as T);
    } catch {
      // data rusak atau storage tidak tersedia
      return this.fallback;
    }
  }

  write(value: T): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(value));
    } catch {
      // abaikan: kuota penuh atau mode privat
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(this.key);
    } catch {
      // abaikan
    }
  }
}
