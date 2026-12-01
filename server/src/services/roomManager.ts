import crypto from 'node:crypto';
import type { PomodoroMode } from './roomTypes.js';
import type {
  RoomChatMessage,
  RoomMember,
  RoomSettings,
  RoomState,
  RoomTimerState,
} from './roomTypes.js';

interface InternalMember {
  id: string;
  name: string;
  color: string;
  joinedAt: number;
  sockets: Set<string>;
}

interface InternalRoom {
  code: string;
  name: string;
  hostId: string;
  createdAt: number;
  updatedAt: number;
  settings: RoomSettings;
  timer: RoomTimerState;
  members: Map<string, InternalMember>;
  messages: RoomChatMessage[];
}

export interface JoinResult {
  ok: boolean;
  error?: string;
  room?: RoomState;
  isHost?: boolean;
  mode?: RoomTimerState['mode'];
}

export interface RoomError {
  ok: false;
  error: string;
  status: number;
}

const MAX_MEMBERS = 12;
const MAX_ROOMS = 400;
const MAX_MESSAGES = 80;
const ROOM_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const EMPTY_ROOM_TTL_MS = 1000 * 60 * 30;

const MEMBER_COLORS = [
  '#6366f1',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#a855f7',
  '#0ea5e9',
  '#84cc16',
];

const rooms = new Map<string, InternalRoom>();

function clampMinutes(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(120, Math.max(1, Math.round(value)));
}

function codeGen(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

function uniqueCode(): string {
  let code = codeGen();
  while (rooms.has(code)) code = codeGen();
  return code;
}

function makeTimer(settings: RoomSettings): RoomTimerState {
  return {
    mode: 'fokus',
    running: false,
    durationSeconds: settings.focusMinutes * 60,
    remainingSeconds: settings.focusMinutes * 60,
    endsAt: null,
    round: 1,
    updatedAt: Date.now(),
  };
}

function maxRemaining(mode: PomodoroMode, settings: RoomSettings): number {
  return (mode === 'fokus' ? settings.focusMinutes : settings.breakMinutes) * 60;
}

export function createRoom(
  name: string,
  host: { id: string; name: string },
  requestedSettings?: Partial<RoomSettings>,
): RoomState {
  if (rooms.size >= MAX_ROOMS) {
    throw new Error('Kapasitas server untuk ruang belajar sedang penuh. Coba lagi nanti.');
  }

  const settings: RoomSettings = {
    focusMinutes: clampMinutes(requestedSettings?.focusMinutes ?? 25, 25),
    breakMinutes: clampMinutes(requestedSettings?.breakMinutes ?? 5, 5),
  };

  const code = uniqueCode();
  const now = Date.now();
  const room: InternalRoom = {
    code,
    name: name.trim().slice(0, 80) || `Ruang ${host.name.trim().slice(0, 40) || 'Belajar'}`,
    hostId: host.id,
    createdAt: now,
    updatedAt: now,
    settings,
    timer: makeTimer(settings),
    members: new Map(),
    messages: [
      {
        id: crypto.randomUUID(),
        participantId: 'system',
        name: 'StudyTrack',
        text: 'Ruang belajar dibuat. Bagikan kode ruang kepada temanmu!',
        createdAt: now,
        system: true,
      },
    ],
  };

  rooms.set(code, room);
  return sanitize(room);
}

export function listRooms(): Array<{
  code: string;
  name: string;
  memberCount: number;
  hostName: string;
  mode: PomodoroMode;
  running: boolean;
  createdAt: number;
}> {
  return [...rooms.values()]
    .filter((room) => room.members.size > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 20)
    .map((room) => ({
      code: room.code,
      name: room.name,
      memberCount: room.members.size,
      hostName: room.members.get(room.hostId)?.name ?? 'Host',
      mode: room.timer.mode,
      running: room.timer.running,
      createdAt: room.createdAt,
    }));
}

export function getRoom(code: string): RoomState | null {
  const room = rooms.get(code.toUpperCase());
  return room ? sanitize(room) : null;
}

function internalRoom(code: string): InternalRoom | null {
  return rooms.get(code.toUpperCase()) ?? null;
}

export function joinRoom(
  code: string,
  participant: { id: string; name: string },
  socketId: string,
): JoinResult {
  const room = internalRoom(code);
  if (!room) return { ok: false, error: 'Ruang belajar tidak ditemukan.' };

  const existing = room.members.get(participant.id);
  if (existing) {
    existing.sockets.add(socketId);
    if (participant.name.trim()) {
      existing.name = participant.name.trim().slice(0, 40);
    }
  } else {
    if (room.members.size >= MAX_MEMBERS) {
      return { ok: false, error: `Ruang penuh (maksimal ${MAX_MEMBERS} peserta).` };
    }
    room.members.set(participant.id, {
      id: participant.id,
      name: participant.name.trim().slice(0, 40) || 'Mahasiswa',
      color: MEMBER_COLORS[room.members.size % MEMBER_COLORS.length] ?? '#6366f1',
      joinedAt: Date.now(),
      sockets: new Set([socketId]),
    });
  }

  room.updatedAt = Date.now();
  return {
    ok: true,
    room: sanitize(room),
    isHost: room.hostId === participant.id,
    mode: room.timer.mode,
  };
}

export function leaveRoom(
  code: string,
  participantId: string,
  socketId: string,
): { room: RoomState | null; deleted: boolean } {
  const room = internalRoom(code);
  if (!room) return { room: null, deleted: true };

  const member = room.members.get(participantId);
  if (member) {
    member.sockets.delete(socketId);
    if (member.sockets.size === 0) {
      room.members.delete(participantId);
    }
  }

  if (room.members.size === 0) {
    // Ruang kosong tetap disimpan sebentar agar host bisa kembali, lalu dibersihkan.
    room.updatedAt = Date.now();
    return { room: sanitize(room), deleted: false };
  }

  if (!room.members.has(room.hostId)) {
    const nextHost = [...room.members.values()].sort((a, b) => a.joinedAt - b.joinedAt)[0];
    if (nextHost) {
      room.hostId = nextHost.id;
      pushSystemMessage(room, `${nextHost.name} menjadi host ruang.`);
    }
  }

  room.updatedAt = Date.now();
  return { room: sanitize(room), deleted: false };
}

export function isHost(code: string, participantId: string): boolean {
  return internalRoom(code)?.hostId === participantId;
}

export function setRoomTimer(
  code: string,
  participantId: string,
  action: 'start' | 'pause' | 'reset' | 'switch-mode' | 'settings',
  payload: { mode?: PomodoroMode; settings?: Partial<RoomSettings> },
): { ok: true; room: RoomState } | RoomError {
  const room = internalRoom(code);
  if (!room) return { ok: false, error: 'Ruang belajar tidak ditemukan.', status: 404 };
  if (room.hostId !== participantId) {
    return { ok: false, error: 'Hanya host yang dapat mengatur timer bersama.', status: 403 };
  }

  const now = Date.now();

  if (action === 'start') {
    if (room.timer.running) return { ok: true, room: sanitize(room) };
    const remaining =
      room.timer.remainingSeconds > 0
        ? room.timer.remainingSeconds
        : maxRemaining(room.timer.mode, room.settings);
    room.timer = {
      ...room.timer,
      running: true,
      remainingSeconds: remaining,
      endsAt: now + remaining * 1000,
      updatedAt: now,
    };
  } else if (action === 'pause') {
    if (!room.timer.running || !room.timer.endsAt) return { ok: true, room: sanitize(room) };
    const remaining = Math.max(0, Math.ceil((room.timer.endsAt - now) / 1000));
    room.timer = {
      ...room.timer,
      running: false,
      remainingSeconds: remaining,
      endsAt: null,
      updatedAt: now,
    };
  } else if (action === 'reset') {
    const duration = maxRemaining(room.timer.mode, room.settings);
    room.timer = {
      ...room.timer,
      running: false,
      remainingSeconds: duration,
      durationSeconds: duration,
      endsAt: null,
      updatedAt: now,
    };
  } else if (action === 'switch-mode') {
    const mode = payload.mode === 'istirahat' ? 'istirahat' : 'fokus';
    const duration = maxRemaining(mode, room.settings);
    room.timer = {
      ...room.timer,
      mode,
      running: false,
      remainingSeconds: duration,
      durationSeconds: duration,
      endsAt: null,
      updatedAt: now,
    };
  } else if (action === 'settings') {
    const focusMinutes = clampMinutes(payload.settings?.focusMinutes ?? room.settings.focusMinutes, 25);
    const breakMinutes = clampMinutes(payload.settings?.breakMinutes ?? room.settings.breakMinutes, 5);
    room.settings = { focusMinutes, breakMinutes };
    if (!room.timer.running) {
      const duration = maxRemaining(room.timer.mode, room.settings);
      room.timer = {
        ...room.timer,
        remainingSeconds: duration,
        durationSeconds: duration,
        endsAt: null,
        updatedAt: now,
      };
    }
  }

  room.updatedAt = now;
  return { ok: true, room: sanitize(room) };
}

export function addRoomMessage(
  code: string,
  participantId: string,
  text: string,
): { ok: true; room: RoomState } | RoomError {
  const room = internalRoom(code);
  if (!room) return { ok: false, error: 'Ruang belajar tidak ditemukan.', status: 404 };
  const member = room.members.get(participantId);
  if (!member) return { ok: false, error: 'Kamu belum bergabung di ruang ini.', status: 403 };

  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!clean) return { ok: true, room: sanitize(room) };

  room.messages.push({
    id: crypto.randomUUID(),
    participantId,
    name: member.name,
    text: clean,
    createdAt: Date.now(),
  });
  if (room.messages.length > MAX_MESSAGES) {
    room.messages = room.messages.slice(-MAX_MESSAGES);
  }
  room.updatedAt = Date.now();
  return { ok: true, room: sanitize(room) };
}

function pushSystemMessage(room: InternalRoom, text: string): void {
  room.messages.push({
    id: crypto.randomUUID(),
    participantId: 'system',
    name: 'StudyTrack',
    text,
    createdAt: Date.now(),
    system: true,
  });
  if (room.messages.length > MAX_MESSAGES) {
    room.messages = room.messages.slice(-MAX_MESSAGES);
  }
}

export interface TimerCompletion {
  code: string;
  room: RoomState;
  finishedMode: PomodoroMode;
  nextMode: PomodoroMode;
  round: number;
  focusMinutes: number;
}

/** Dipanggil setiap detik oleh server; mengembalikan timer yang baru selesai. */
export function tickRoomTimers(): TimerCompletion[] {
  const now = Date.now();
  const completions: TimerCompletion[] = [];

  for (const room of rooms.values()) {
    if (!room.timer.running || !room.timer.endsAt || room.timer.endsAt > now) continue;

    const finishedMode = room.timer.mode;
    const nextMode: PomodoroMode = finishedMode === 'fokus' ? 'istirahat' : 'fokus';
    if (finishedMode === 'fokus') room.timer.round += 1;

    const duration = maxRemaining(nextMode, room.settings);
    room.timer = {
      ...room.timer,
      mode: nextMode,
      running: false,
      endsAt: null,
      remainingSeconds: duration,
      durationSeconds: duration,
      updatedAt: now,
    };
    room.updatedAt = now;

    completions.push({
      code: room.code,
      room: sanitize(room),
      finishedMode,
      nextMode,
      round: room.timer.round,
      focusMinutes: room.settings.focusMinutes,
    });
  }

  return completions;
}

export function cleanupRooms(): void {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const emptyFor = room.members.size === 0 ? now - room.updatedAt : 0;
    if (now - room.createdAt > ROOM_TTL_MS || emptyFor > EMPTY_ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
}

export function sanitize(room: InternalRoom): RoomState {
  const members: RoomMember[] = [...room.members.values()]
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((member) => ({
      id: member.id,
      name: member.name,
      color: member.color,
      isHost: member.id === room.hostId,
      joinedAt: member.joinedAt,
    }));

  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    createdAt: room.createdAt,
    members,
    timer: { ...room.timer },
    settings: { ...room.settings },
    messages: room.messages.slice(-MAX_MESSAGES),
  };
}

export function roomExists(code: string): boolean {
  return rooms.has(code.toUpperCase());
}
