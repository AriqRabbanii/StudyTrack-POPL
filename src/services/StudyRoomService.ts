import { io, type Socket } from 'socket.io-client';
import { apiUrl, SOCKET_URL } from '../config/runtime';
import type { PomodoroMode, RoomState, RoomSummary } from '../types';

export interface RoomParticipantIdentity {
  id: string;
  name: string;
}

export interface CreateRoomOptions {
  name: string;
  focusMinutes: number;
  breakMinutes: number;
}

interface JoinAck {
  ok: boolean;
  state?: RoomState;
  isHost?: boolean;
  error?: string;
}

interface TimerCompletion {
  finishedMode: PomodoroMode;
  nextMode: PomodoroMode;
  round: number;
  focusMinutes: number;
}

type StateHandler = (room: RoomState) => void;
type CompletionHandler = (event: TimerCompletion) => void;
type ConnectionHandler = (connected: boolean) => void;
type ErrorHandler = (message: string) => void;

const DEVICE_KEY = 'studytrack:device-id';
const NAME_KEY = 'studytrack:display-name';

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const created = randomId();
    localStorage.setItem(DEVICE_KEY, created);
    return created;
  } catch {
    return randomId();
  }
}

export function getSavedDisplayName(): string {
  try {
    return localStorage.getItem(NAME_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveDisplayName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name.trim());
  } catch {
    // abaikan
  }
}

export class StudyRoomService {
  private socket: Socket | null = null;
  private joinedCode: string | null = null;
  private identity: RoomParticipantIdentity | null = null;

  private onState: StateHandler | null = null;
  private onCompleted: CompletionHandler | null = null;
  private onConnection: ConnectionHandler | null = null;
  private onError: ErrorHandler | null = null;

  setHandlers(handlers: {
    onState?: StateHandler;
    onCompleted?: CompletionHandler;
    onConnection?: ConnectionHandler;
    onError?: ErrorHandler;
  }): void {
    this.onState = handlers.onState ?? null;
    this.onCompleted = handlers.onCompleted ?? null;
    this.onConnection = handlers.onConnection ?? null;
    this.onError = handlers.onError ?? null;
  }

  clearHandlers(): void {
    this.onState = null;
    this.onCompleted = null;
    this.onConnection = null;
    this.onError = null;
  }

  private ensureSocket(): Socket {
    if (this.socket) return this.socket;
    const options = {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
    };
    const socket = SOCKET_URL ? io(SOCKET_URL, options) : io(options);
    this.socket = socket;

    socket.on('connect', () => {
      this.onConnection?.(true);
      if (this.joinedCode && this.identity) {
        socket.emit('room:join', { code: this.joinedCode, participant: this.identity }, (ack: JoinAck) => {
          if (ack?.ok && ack.state) this.onState?.(ack.state);
        });
      }
    });
    socket.on('disconnect', () => this.onConnection?.(false));
    socket.on('connect_error', () => {
      this.onConnection?.(false);
      this.onError?.('Tidak dapat terhubung ke server ruang belajar.');
    });
    socket.on('room:state', (state: RoomState) => this.onState?.(state));
    socket.on('room:timer:completed', (event: TimerCompletion) => this.onCompleted?.(event));
    return socket;
  }

  async listRooms(): Promise<RoomSummary[]> {
    const res = await fetch(apiUrl('/api/rooms'));
    if (!res.ok) throw new Error('Gagal memuat daftar ruang belajar.');
    const data = (await res.json()) as { rooms: RoomSummary[] };
    return data.rooms;
  }

  async createRoom(options: CreateRoomOptions, identity: RoomParticipantIdentity): Promise<RoomState> {
    const res = await fetch(apiUrl('/api/rooms'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: options.name,
        host: identity,
        settings: {
          focusMinutes: options.focusMinutes,
          breakMinutes: options.breakMinutes,
        },
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      room?: RoomState;
      error?: { message?: string };
    };
    if (!res.ok || !data.room) {
      throw new Error(data.error?.message ?? 'Gagal membuat ruang belajar.');
    }
    return data.room;
  }

  join(code: string, identity: RoomParticipantIdentity): Promise<{ state: RoomState; isHost: boolean }> {
    const socket = this.ensureSocket();
    this.joinedCode = code.trim().toUpperCase();
    this.identity = identity;
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(new Error('Waktu koneksi ke ruang belajar habis. Coba lagi.'));
      }, 10_000);

      socket.emit(
        'room:join',
        { code: this.joinedCode, participant: identity },
        (ack: JoinAck) => {
          window.clearTimeout(timer);
          if (!ack?.ok || !ack.state) {
            this.joinedCode = null;
            reject(new Error(ack?.error ?? 'Gagal bergabung ke ruang belajar.'));
            return;
          }
          resolve({ state: ack.state, isHost: Boolean(ack.isHost) });
        },
      );
    });
  }

  leave(): void {
    if (this.socket) {
      this.socket.emit('room:leave');
    }
    this.joinedCode = null;
    this.identity = null;
  }

  disconnect(): void {
    this.leave();
    this.socket?.disconnect();
    this.socket = null;
    this.clearHandlers();
  }

  sendTimer(
    action: 'start' | 'pause' | 'reset' | 'switch-mode' | 'settings',
    payload: { mode?: PomodoroMode; settings?: { focusMinutes: number; breakMinutes: number } } = {},
  ): void {
    if (!this.socket || !this.joinedCode || !this.identity) return;
    this.socket.emit(
      'room:timer',
      {
        code: this.joinedCode,
        participantId: this.identity.id,
        action,
        ...payload,
      },
      (ack: { ok?: boolean; error?: string }) => {
        if (ack?.error) this.onError?.(ack.error);
      },
    );
  }

  sendChat(text: string): void {
    if (!this.socket || !this.joinedCode || !this.identity) return;
    const clean = text.trim();
    if (!clean) return;
    this.socket.emit(
      'room:chat',
      {
        code: this.joinedCode,
        participantId: this.identity.id,
        text: clean,
      },
      (ack: { ok?: boolean; error?: string }) => {
        if (ack?.error) this.onError?.(ack.error);
      },
    );
  }
}

export const studyRoomService = new StudyRoomService();
