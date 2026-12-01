import { useCallback, useEffect, useRef, useState } from 'react';
import { pomodoroService } from '../services';
import {
  getDeviceId,
  getSavedDisplayName,
  saveDisplayName,
  studyRoomService,
} from '../services/StudyRoomService';
import type { PomodoroMode, RoomState } from '../types';
import { toISODate } from '../utils/date';
import { showBrowserNotification } from '../utils/notify';
import { playCompletionChime } from '../utils/sound';

export type RoomConnection = 'idle' | 'connecting' | 'connected' | 'disconnected';

export interface RoomCompletionInfo {
  message: string;
  at: number;
}

function identityFor(name: string) {
  return { id: getDeviceId(), name: name.trim() || 'Mahasiswa' };
}

export function useStudyRoom(defaultName?: string) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [connection, setConnection] = useState<RoomConnection>('idle');
  const [displayName, setDisplayNameState] = useState(
    () => getSavedDisplayName() || defaultName?.trim() || 'Mahasiswa',
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [completion, setCompletion] = useState<RoomCompletionInfo | null>(null);
  const codeRef = useRef<string | null>(null);

  const setDisplayName = useCallback((name: string) => {
    setDisplayNameState(name);
    if (name.trim()) saveDisplayName(name);
  }, []);

  useEffect(() => {
    studyRoomService.setHandlers({
      onState: (state) => {
        setRoom(state);
        setConnection('connected');
        codeRef.current = state.code;
      },
      onConnection: (connected) => {
        setConnection(connected ? 'connected' : 'disconnected');
      },
      onError: (message) => setError(message),
      onCompleted: (event) => {
        if (event.finishedMode === 'fokus') {
          pomodoroService.addSession(toISODate(new Date()), event.focusMinutes, null);
          playCompletionChime();
          void showBrowserNotification('Sesi fokus bersama selesai 🎉', {
            body: `Waktunya istirahat. Ronde ${event.round} selesai — ${event.focusMinutes} menit tercatat.`,
            tag: 'study-room-focus',
            url: '/ruang-belajar',
          });
          setCompletion({
            message: `Sesi fokus ronde ${event.round} selesai. ${event.focusMinutes} menit tercatat otomatis.`,
            at: Date.now(),
          });
        } else {
          playCompletionChime();
          void showBrowserNotification('Istirahat selesai ☕', {
            body: 'Siap lanjut sesi fokus berikutnya bersama teman-teman?',
            tag: 'study-room-break',
            url: '/ruang-belajar',
          });
          setCompletion({ message: 'Istirahat selesai. Timer siap untuk sesi fokus berikutnya.', at: Date.now() });
        }
      },
    });

    return () => {
      studyRoomService.leave();
      studyRoomService.clearHandlers();
    };
  }, []);

  const createRoom = useCallback(
    async (roomName: string, focusMinutes: number, breakMinutes: number) => {
      setBusy(true);
      setError(null);
      try {
        const identity = identityFor(displayName);
        saveDisplayName(identity.name);
        const created = await studyRoomService.createRoom(
          { name: roomName, focusMinutes, breakMinutes },
          identity,
        );
        const joined = await studyRoomService.join(created.code, identity);
        codeRef.current = joined.state.code;
        setRoom(joined.state);
        setConnection('connected');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal membuat ruang belajar.');
      } finally {
        setBusy(false);
      }
    },
    [displayName],
  );

  const joinRoom = useCallback(
    async (code: string) => {
      const clean = code.trim().toUpperCase();
      if (!clean) {
        setError('Masukkan kode ruang terlebih dahulu.');
        return;
      }
      setBusy(true);
      setError(null);
      setConnection('connecting');
      try {
        const identity = identityFor(displayName);
        saveDisplayName(identity.name);
        const joined = await studyRoomService.join(clean, identity);
        codeRef.current = joined.state.code;
        setRoom(joined.state);
        setConnection('connected');
      } catch (err) {
        setConnection('idle');
        setError(err instanceof Error ? err.message : 'Gagal bergabung ke ruang belajar.');
      } finally {
        setBusy(false);
      }
    },
    [displayName],
  );

  const leaveRoom = useCallback(() => {
    studyRoomService.leave();
    codeRef.current = null;
    setRoom(null);
    setConnection('idle');
    setCompletion(null);
  }, []);

  const sendTimer = useCallback(
    (
      action: 'start' | 'pause' | 'reset' | 'switch-mode' | 'settings',
      payload: { mode?: PomodoroMode; settings?: { focusMinutes: number; breakMinutes: number } } = {},
    ) => {
      setError(null);
      studyRoomService.sendTimer(action, payload);
    },
    [],
  );

  const sendChat = useCallback((text: string) => {
    studyRoomService.sendChat(text);
  }, []);

  const isHost = Boolean(room && room.hostId === getDeviceId());

  return {
    room,
    isHost,
    connection,
    error,
    busy,
    completion,
    displayName,
    setDisplayName,
    createRoom,
    joinRoom,
    leaveRoom,
    sendTimer,
    sendChat,
    clearError: () => setError(null),
    clearCompletion: () => setCompletion(null),
  };
}
