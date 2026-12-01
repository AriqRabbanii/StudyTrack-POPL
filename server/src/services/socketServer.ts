import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { allowedOrigins } from '../config/env.js';
import {
  addRoomMessage,
  cleanupRooms,
  joinRoom,
  leaveRoom,
  setRoomTimer,
  tickRoomTimers,
  type RoomError,
} from './roomManager.js';
import type { PomodoroMode } from './roomTypes.js';

interface SocketData {
  roomCode?: string;
  participantId?: string;
  participantName?: string;
}

type AppSocket = Socket<Record<string, any>, Record<string, any>, Record<string, any>, SocketData>;

function ackError(ack: unknown, error: RoomError): void {
  if (typeof ack === 'function') {
    ack({ ok: false, error: error.error });
  }
}

function doJoin(io: Server, socket: AppSocket, payload: unknown, ack: unknown): void {
  const data = payload as { code?: string; participant?: { id?: string; name?: string } } | null;
  const code = typeof data?.code === 'string' ? data.code.trim().toUpperCase() : '';
  const participantId = data?.participant?.id?.trim();
  const participantName = data?.participant?.name?.trim() || 'Mahasiswa';

  if (!code || !participantId) {
    ackError(ack, { ok: false, error: 'Kode ruang dan identitas peserta wajib diisi.', status: 400 });
    return;
  }

  if (socket.data.roomCode && socket.data.roomCode !== code) {
    leaveCurrent(io, socket);
  }

  const result = joinRoom(code, { id: participantId, name: participantName }, socket.id);
  if (!result.ok || !result.room) {
    ackError(ack, { ok: false, error: result.error ?? 'Gagal bergabung.', status: 400 });
    return;
  }

  socket.data.roomCode = code;
  socket.data.participantId = participantId;
  socket.data.participantName = participantName;
  socket.join(code);

  if (typeof ack === 'function') {
    ack({ ok: true, state: result.room, isHost: result.isHost });
  }
  io.to(code).emit('room:state', result.room);
}

function leaveCurrent(io: Server, socket: AppSocket): void {
  const code = socket.data.roomCode;
  const participantId = socket.data.participantId;
  if (!code || !participantId) return;

  socket.leave(code);
  const result = leaveRoom(code, participantId, socket.id);
  socket.data.roomCode = undefined;
  if (result.room) io.to(code).emit('room:state', result.room);
}

export function attachSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: false,
    },
    path: '/socket.io',
  });

  io.on('connection', (socket) => {
    const appSocket = socket as AppSocket;
    appSocket.emit('room:connected', { socketId: socket.id });

    appSocket.on('room:join', (payload: unknown, ack: unknown) => {
      doJoin(io, appSocket, payload, ack);
    });

    appSocket.on('room:leave', () => {
      leaveCurrent(io, appSocket);
    });

    appSocket.on('room:timer', (payload: unknown, ack: unknown) => {
      const data = payload as
        | {
            code?: string;
            participantId?: string;
            action?: 'start' | 'pause' | 'reset' | 'switch-mode' | 'settings';
            mode?: PomodoroMode;
            settings?: { focusMinutes?: number; breakMinutes?: number };
          }
        | null;
      const code = data?.code?.toUpperCase() ?? appSocket.data.roomCode;
      const participantId = data?.participantId ?? appSocket.data.participantId;
      const action = data?.action;
      if (!code || !participantId || !action) {
        ackError(ack, { ok: false, error: 'Permintaan timer tidak valid.', status: 400 });
        return;
      }

      const result = setRoomTimer(code, participantId, action, {
        mode: data.mode,
        settings: data.settings,
      });
      if (!result.ok) {
        ackError(ack, result);
        return;
      }
      if (typeof ack === 'function') ack({ ok: true, state: result.room });
      io.to(code).emit('room:state', result.room);
    });

    appSocket.on('room:chat', (payload: unknown, ack: unknown) => {
      const data = payload as { code?: string; participantId?: string; text?: string } | null;
      const code = data?.code?.toUpperCase() ?? appSocket.data.roomCode;
      const participantId = data?.participantId ?? appSocket.data.participantId;
      if (!code || !participantId) {
        ackError(ack, { ok: false, error: 'Kamu belum bergabung di ruang ini.', status: 403 });
        return;
      }
      const result = addRoomMessage(code, participantId, String(data?.text ?? ''));
      if (!result.ok) {
        ackError(ack, result);
        return;
      }
      if (typeof ack === 'function') ack({ ok: true });
      io.to(code).emit('room:state', result.room);
    });

    appSocket.on('disconnect', () => {
      leaveCurrent(io, appSocket);
    });
  });

  const timerLoop = setInterval(() => {
    const completions = tickRoomTimers();
    for (const completion of completions) {
      io.to(completion.code).emit('room:timer:completed', {
        finishedMode: completion.finishedMode,
        nextMode: completion.nextMode,
        round: completion.round,
        focusMinutes: completion.focusMinutes,
      });
      io.to(completion.code).emit('room:state', completion.room);
    }
  }, 1000);

  const cleanupLoop = setInterval(cleanupRooms, 1000 * 60 * 5);

  httpServer.on('close', () => {
    clearInterval(timerLoop);
    clearInterval(cleanupLoop);
    io.close();
  });

  return io;
}
