import type {
  AuthResponse,
  CloudSyncState,
  CloudUser,
  StudyDataSnapshot,
  WorkspaceInfo,
} from '../types';
import { apiUrl } from '../config/runtime';
import { emitDataChanged, LOCAL_CHANGE_EVENT } from './events';
import { PomodoroService } from './PomodoroService';
import { pomodoroSettingsService } from './PomodoroSettingsService';
import { ScheduleService } from './ScheduleService';
import { TaskService } from './TaskService';

const TOKEN_KEY = 'studytrack:auth-token';
const LAST_SYNC_KEY = 'studytrack:last-sync';
const SYNC_INTERVAL_MS = 30_000;
const CHANGE_DEBOUNCE_MS = 1500;

type Listener = () => void;

export class CloudApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

interface SyncResponse {
  workspace: WorkspaceInfo;
  revision: number;
  updatedAt: string;
  changed?: boolean;
  data: StudyDataSnapshot;
}

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function readLastSync(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

function writeLastSync(value: string): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, value);
  } catch {
    // abaikan
  }
}

/**
 * Hybrid storage: data selalu ditulis instan ke localStorage, lalu disinkronkan
 * ke backend cloud secara berkala / setelah perubahan. Konflik diselesaikan
 * per entitas berdasarkan `updatedAt` (last-write-wins) dan tombstone.
 */
export class CloudSyncService {
  private readonly scheduleService = new ScheduleService();
  private readonly taskService = new TaskService();
  private readonly pomodoroService = new PomodoroService();

  private state: CloudSyncState = {
    user: null,
    workspace: null,
    status: readStoredToken() ? 'connecting' : 'local',
    lastSyncedAt: readLastSync(),
    lastError: null,
    pendingChanges: false,
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
  };

  private listeners = new Set<Listener>();
  private initialized = false;
  private syncing = false;
  private token: string | null = readStoredToken();
  private debounceTimer: number | null = null;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    this.init();
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = (): CloudSyncState => this.state;

  private setState(patch: Partial<CloudSyncState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    window.addEventListener(LOCAL_CHANGE_EVENT, () => {
      if (!this.token) return;
      this.setPending(true);
      this.scheduleSync();
    });

    window.addEventListener('online', () => {
      this.setState({ online: true });
      if (this.token) void this.syncNow();
    });

    window.addEventListener('offline', () => {
      this.setState({ online: false, status: this.token ? 'offline' : 'local' });
    });

    window.addEventListener('focus', () => {
      if (this.token && document.visibilityState === 'visible') void this.syncNow();
    });

    document.addEventListener('visibilitychange', () => {
      if (this.token && document.visibilityState === 'visible') void this.syncNow();
    });

    window.setInterval(() => {
      if (this.token) void this.syncNow();
    }, SYNC_INTERVAL_MS);

    if (this.token) {
      void this.bootstrap();
    }
  }

  private async bootstrap(): Promise<void> {
    if (!this.token) return;
    this.setState({ status: 'connecting', lastError: null });
    try {
      const data = await this.request<{ user: CloudUser; workspace: WorkspaceInfo }>('/api/auth/me');
      this.setState({ user: data.user, workspace: data.workspace });
      await this.syncNow(true);
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        this.clearSession('Sesi cloud berakhir. Silakan masuk kembali.');
        return;
      }
      this.setState({
        status: this.state.online ? 'error' : 'offline',
        lastError: err instanceof Error ? err.message : 'Gagal terhubung ke cloud.',
      });
    }
  }

  async register(name: string, email: string, password: string): Promise<void> {
    const result = await this.publicRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    this.acceptAuth(result);
    await this.syncNow(true);
  }

  async login(email: string, password: string): Promise<void> {
    const result = await this.publicRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.acceptAuth(result);
    await this.syncNow(true);
  }

  logout(): void {
    this.clearSession(null);
  }

  private acceptAuth(result: AuthResponse): void {
    this.token = result.token;
    try {
      localStorage.setItem(TOKEN_KEY, result.token);
    } catch {
      // abaikan
    }
    this.setState({
      user: result.user,
      workspace: result.workspace,
      status: 'connecting',
      lastError: null,
      pendingChanges: false,
    });
  }

  private clearSession(message: string | null): void {
    this.token = null;
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // abaikan
    }
    this.setState({
      user: null,
      workspace: null,
      status: 'local',
      lastError: message,
      pendingChanges: false,
    });
  }

  private setPending(pending: boolean): void {
    if (this.state.pendingChanges === pending) return;
    this.setState({ pendingChanges: pending });
  }

  private scheduleSync(): void {
    if (this.debounceTimer !== null) window.clearTimeout(this.debounceTimer);
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      void this.syncNow();
    }, CHANGE_DEBOUNCE_MS);
  }

  private readLocalSnapshot(): StudyDataSnapshot {
    return {
      courses: this.scheduleService.getAllRaw(),
      tasks: this.taskService.getAllRaw(),
      sessions: this.pomodoroService.getAllRaw(),
      pomodoroSettings: pomodoroSettingsService.getRaw(),
    };
  }

  private applyRemoteSnapshot(data: StudyDataSnapshot): void {
    this.scheduleService.replaceAll(data.courses ?? [], true);
    this.taskService.replaceAll(data.tasks ?? [], true);
    this.pomodoroService.replaceAll(data.sessions ?? [], true);
    pomodoroSettingsService.replace(data.pomodoroSettings ?? null);
    emitDataChanged('cloud-sync');
  }

  /** Dipakai service lain (integrasi, notifikasi) yang membutuhkan sesi cloud. */
  async authorizedRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    return this.request<T>(path, init);
  }

  async syncNow(forceApply = false): Promise<void> {
    if (!this.token) return;
    if (this.syncing) {
      this.setPending(true);
      return;
    }
    if (!navigator.onLine) {
      this.setState({ status: 'offline', online: false });
      return;
    }

    this.syncing = true;
    this.setState({ status: 'syncing', lastError: null });

    try {
      const localSnapshot = this.readLocalSnapshot();
      const result = await this.request<SyncResponse>('/api/sync', {
        method: 'POST',
        body: JSON.stringify({ data: localSnapshot }),
      });

      const remoteJson = JSON.stringify(result.data);
      const localJson = JSON.stringify(localSnapshot);
      if (forceApply || remoteJson !== localJson) {
        this.applyRemoteSnapshot(result.data);
      }

      writeLastSync(result.updatedAt);
      this.setState({
        workspace: result.workspace,
        status: 'synced',
        lastSyncedAt: result.updatedAt,
        pendingChanges: false,
        lastError: null,
        online: true,
      });
    } catch (err) {
      if (err instanceof CloudApiError && err.status === 401) {
        this.clearSession('Sesi cloud berakhir. Silakan masuk kembali.');
        return;
      }
      this.setState({
        status: navigator.onLine ? 'error' : 'offline',
        lastError: err instanceof Error ? err.message : 'Sinkronisasi gagal.',
      });
    } finally {
      this.syncing = false;
    }
  }

  private async publicRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(apiUrl(path), {
        ...init,
        headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
      });
    } catch {
      throw new CloudApiError('Tidak dapat terhubung ke server. Periksa koneksi internet.', 'NETWORK', 0);
    }

    const data = (await response.json().catch(() => ({}))) as {
      error?: { code?: string; message?: string };
    };

    if (!response.ok) {
      throw new CloudApiError(
        data.error?.message ?? 'Permintaan ke server gagal.',
        data.error?.code ?? 'REQUEST_FAILED',
        response.status,
      );
    }
    return data as T;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (!this.token) {
      throw new CloudApiError('Belum masuk ke akun cloud.', 'UNAUTHORIZED', 401);
    }
    return this.publicRequest<T>(path, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.token}`,
        ...(init.headers ?? {}),
      },
    });
  }
}

export const cloudSyncService = new CloudSyncService();
