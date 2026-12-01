import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import PageHeader from '../../components/PageHeader';
import {
  IconCheck,
  IconClock,
  IconCopy,
  IconCrown,
  IconFlame,
  IconLogOut,
  IconMessageSquare,
  IconPause,
  IconPlay,
  IconRefresh,
  IconRotateCcw,
  IconSend,
  IconSparkles,
  IconTimer,
  IconUsers,
} from '../../components/icons';
import type { PomodoroMode, RoomState, RoomSummary } from '../../types';
import type { RoomCompletionInfo, RoomConnection } from '../../hooks/useStudyRoom';

interface StudyRoomsViewProps {
  room: RoomState | null;
  isHost: boolean;
  connection: RoomConnection;
  error: string | null;
  busy: boolean;
  completion: RoomCompletionInfo | null;
  displayName: string;
  publicRooms: RoomSummary[];
  loadingRooms: boolean;
  onDisplayNameChange: (name: string) => void;
  onCreateRoom: (name: string, focusMinutes: number, breakMinutes: number) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onTimerAction: (
    action: 'start' | 'pause' | 'reset' | 'switch-mode' | 'settings',
    payload?: { mode?: PomodoroMode; settings?: { focusMinutes: number; breakMinutes: number } },
  ) => void;
  onSendChat: (text: string) => void;
  onRefreshRooms: () => void;
  onClearError: () => void;
  onClearCompletion: () => void;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function formatChatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export default function StudyRoomsView(props: StudyRoomsViewProps) {
  const {
    room,
    isHost,
    connection,
    error,
    busy,
    completion,
    displayName,
    publicRooms,
    loadingRooms,
    onDisplayNameChange,
    onCreateRoom,
    onJoinRoom,
    onLeaveRoom,
    onTimerAction,
    onSendChat,
    onRefreshRooms,
    onClearError,
    onClearCompletion,
  } = props;

  const [roomName, setRoomName] = useState('');
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [chatText, setChatText] = useState('');
  const [settingsFocus, setSettingsFocus] = useState(room?.settings.focusMinutes ?? 25);
  const [settingsBreak, setSettingsBreak] = useState(room?.settings.breakMinutes ?? 5);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!room?.timer.running) return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(interval);
  }, [room?.timer.running]);

  useEffect(() => {
    if (room) {
      setSettingsFocus(room.settings.focusMinutes);
      setSettingsBreak(room.settings.breakMinutes);
    }
  }, [room?.settings.focusMinutes, room?.settings.breakMinutes]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [room?.messages.length]);

  const remaining = useMemo(() => {
    if (!room) return 0;
    if (!room.timer.running || !room.timer.endsAt) return room.timer.remainingSeconds;
    return Math.max(0, Math.ceil((room.timer.endsAt - now) / 1000));
  }, [room, now]);

  const progress = room
    ? Math.min(1, Math.max(0, (room.timer.durationSeconds - remaining) / room.timer.durationSeconds))
    : 0;

  const handleCopy = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleChatSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  if (!room) {
    return (
      <>
        <PageHeader
          title="Ruang Belajar"
          subtitle="Fokus bersama teman dalam satu timer Pomodoro. Buat ruang, bagikan kode, dan belajar serentak."
          badge={
            <span className="chip">
              <IconUsers size={13} /> Kolaborasi real-time
            </span>
          }
          action={
            <button type="button" className="btn secondary" onClick={onRefreshRooms} disabled={loadingRooms}>
              <IconRefresh size={16} /> {loadingRooms ? 'Memuat...' : 'Muat ulang'}
            </button>
          }
        />

        {error && (
          <div className="notice error">
            <IconSparkles size={16} />
            <span>{error}</span>
            <button type="button" className="btn ghost sm" onClick={onClearError}>
              Tutup
            </button>
          </div>
        )}

        <section className="panel room-name-panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconUsers size={18} />
              </div>
              <h2>Nama tampilanmu</h2>
            </div>
          </div>
          <p className="muted" style={{ marginBottom: 10 }}>
            Nama ini muncul di daftar peserta dan kolom chat ruang belajar.
          </p>
          <label className="field">
            <span>Nama peserta</span>
            <input
              value={displayName}
              maxLength={40}
              onChange={(event) => onDisplayNameChange(event.target.value)}
              placeholder="Nama kamu"
            />
          </label>
        </section>

        <div className="two-col">
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconFlame size={18} />
                </div>
                <h2>Buat ruang belajar</h2>
              </div>
            </div>
            <div className="field-stack">
              <label className="field">
                <span>Nama ruang (opsional)</span>
                <input
                  value={roomName}
                  maxLength={80}
                  onChange={(event) => setRoomName(event.target.value)}
                  placeholder="Contoh: Belajar UAS Basis Data"
                />
              </label>
              <div className="field-row">
                <label className="field">
                  <span>Fokus (menit)</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={focusMinutes}
                    onChange={(event) => setFocusMinutes(Number(event.target.value))}
                  />
                </label>
                <label className="field">
                  <span>Istirahat (menit)</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={breakMinutes}
                    onChange={(event) => setBreakMinutes(Number(event.target.value))}
                  />
                </label>
              </div>
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy || !displayName.trim()}
              onClick={() => onCreateRoom(roomName, focusMinutes, breakMinutes)}
            >
              <IconPlay size={16} /> {busy ? 'Membuat...' : 'Buat & Masuk'}
            </button>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconUsers size={18} />
                </div>
                <h2>Gabung dengan kode</h2>
              </div>
            </div>
            <p className="muted" style={{ marginBottom: 10 }}>
              Minta kode 6 karakter dari teman yang membuat ruang.
            </p>
            <div className="field-stack">
              <label className="field">
                <span>Kode ruang</span>
                <input
                  value={joinCode}
                  maxLength={6}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') onJoinRoom(joinCode);
                  }}
                  placeholder="Contoh: K4MPUS"
                  className="room-code-input"
                />
              </label>
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={busy || !joinCode.trim() || !displayName.trim()}
              onClick={() => onJoinRoom(joinCode)}
            >
              <IconUsers size={16} /> {busy ? 'Menghubungkan...' : 'Gabung Ruang'}
            </button>
          </section>
        </div>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconClock size={18} />
              </div>
              <h2>Ruang aktif saat ini</h2>
            </div>
            <span className="chip">{publicRooms.length} ruang</span>
          </div>
          {publicRooms.length === 0 ? (
            <div className="empty" style={{ padding: '20px 0' }}>
              <p className="empty-title">Belum ada ruang aktif</p>
              <p className="empty-hint">Jadilah yang pertama membuat ruang belajar hari ini.</p>
            </div>
          ) : (
            <div className="room-list">
              {publicRooms.map((item) => (
                <div key={item.code} className="room-list-item">
                  <div>
                    <p className="room-list-name">{item.name}</p>
                    <p className="muted room-list-meta">
                      <span className="room-code-chip">{item.code}</span>
                      <span>
                        <IconUsers size={13} /> {item.memberCount} peserta
                      </span>
                      <span>
                        <IconTimer size={13} /> {item.mode === 'fokus' ? 'Fokus' : 'Istirahat'}
                        {item.running ? ' • berjalan' : ''}
                      </span>
                      <span>Host: {item.hostName}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn secondary sm"
                    disabled={!displayName.trim()}
                    onClick={() => onJoinRoom(item.code)}
                  >
                    Gabung
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel room-info-panel">
          <h2>Cara kerja ruang belajar</h2>
          <div className="room-info-grid">
            <div>
              <span className="room-info-step">1</span>
              <p>Host membuat ruang dan mengatur durasi fokus/istirahat.</p>
            </div>
            <div>
              <span className="room-info-step">2</span>
              <p>Bagikan kode ruang. Semua peserta melihat timer yang sama.</p>
            </div>
            <div>
              <span className="room-info-step">3</span>
              <p>Saat sesi fokus selesai, menit belajar tercatat otomatis di perangkat masing-masing.</p>
            </div>
          </div>
        </section>
      </>
    );
  }

  const radius = 130;
  const circumference = 2 * Math.PI * radius;

  return (
    <>
      <PageHeader
        title={room.name}
        subtitle={`Kode ruang ${room.code} · ${room.members.length} peserta · ${
          connection === 'connected' ? 'terhubung' : 'menyambung ulang...'
        }`}
        badge={
          <span className={`chip ${connection === 'connected' ? 'chip-online' : 'chip-warning'}`}>
            <span className="status-dot" /> {connection === 'connected' ? 'Live' : 'Reconnecting'}
          </span>
        }
        action={
          <div className="room-header-actions">
            <button type="button" className="btn secondary" onClick={handleCopy}>
              {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
              {copied ? 'Tersalin' : `Kode: ${room.code}`}
            </button>
            <button type="button" className="btn danger-btn" onClick={onLeaveRoom}>
              <IconLogOut size={16} /> Keluar
            </button>
          </div>
        }
      />

      {error && (
        <div className="notice error">
          <IconSparkles size={16} />
          <span>{error}</span>
          <button type="button" className="btn ghost sm" onClick={onClearError}>
            Tutup
          </button>
        </div>
      )}
      {completion && (
        <div className="notice success">
          <IconCheck size={16} />
          <span>{completion.message}</span>
          <button type="button" className="btn ghost sm" onClick={onClearCompletion}>
            Tutup
          </button>
        </div>
      )}
      {connection !== 'connected' && (
        <div className="notice warning">
          <IconRefresh size={16} />
          <span>Koneksi terputus. Socket akan mencoba menyambung ulang otomatis.</span>
        </div>
      )}

      <div className="room-layout">
        <section className={`panel room-timer-panel ${room.timer.mode}`}>
          <div className="room-timer-top">
            <div className="mode-tabs" role="tablist" aria-label="Mode timer bersama">
              {(['fokus', 'istirahat'] as PomodoroMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={room.timer.mode === mode}
                  className={`mode-tab${room.timer.mode === mode ? ' active' : ''}`}
                  disabled={!isHost}
                  onClick={() => onTimerAction('switch-mode', { mode })}
                >
                  {mode === 'fokus' ? '⚡ Fokus' : '☕ Istirahat'}
                </button>
              ))}
            </div>
            <span className="chip">Ronde {room.timer.round}</span>
          </div>

          <div className="room-clock-wrap">
            <svg className="clock-svg-ring room-clock-ring" viewBox="0 0 300 300">
              <circle className="clock-circle-bg" cx="150" cy="150" r={radius} strokeWidth="10" fill="transparent" />
              <circle
                className="clock-circle-fg"
                cx="150"
                cy="150"
                r={radius}
                strokeWidth="10"
                fill="transparent"
                strokeDasharray={circumference}
                strokeDashoffset={circumference - progress * circumference}
              />
            </svg>
            <div className="clock-inner-content">
              <div className="clock" role="timer" aria-live="off">
                {formatClock(remaining)}
              </div>
              <span className="clock-subtext">
                {room.timer.running
                  ? 'Timer bersama berjalan'
                  : isHost
                    ? 'Tekan mulai untuk seluruh ruang'
                    : 'Menunggu host memulai'}
              </span>
            </div>
          </div>

          <div className="timer-actions">
            {isHost ? (
              <>
                {room.timer.running ? (
                  <button type="button" className="btn primary timer-main-btn" onClick={() => onTimerAction('pause')}>
                    <IconPause size={18} /> Jeda
                  </button>
                ) : (
                  <button type="button" className="btn primary timer-main-btn" onClick={() => onTimerAction('start')}>
                    <IconPlay size={18} /> Mulai
                  </button>
                )}
                <button type="button" className="btn ghost large room-reset-btn" onClick={() => onTimerAction('reset')}>
                  <IconRotateCcw size={16} /> Reset
                </button>
              </>
            ) : (
              <p className="room-host-note">
                <IconCrown size={16} /> Timer dikendalikan oleh host ruang.
              </p>
            )}
          </div>

          {isHost && (
            <div className="room-settings-row">
              <label className="field">
                <span>Fokus (menit)</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={settingsFocus}
                  onChange={(event) => setSettingsFocus(Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span>Istirahat (menit)</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={settingsBreak}
                  onChange={(event) => setSettingsBreak(Number(event.target.value))}
                />
              </label>
              <button
                type="button"
                className="btn secondary"
                onClick={() =>
                  onTimerAction('settings', {
                    settings: { focusMinutes: settingsFocus, breakMinutes: settingsBreak },
                  })
                }
              >
                Simpan durasi
              </button>
            </div>
          )}
        </section>

        <aside className="room-sidebar">
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconUsers size={18} />
                </div>
                <h2>Peserta ({room.members.length})</h2>
              </div>
            </div>
            <ul className="room-members">
              {room.members.map((member) => (
                <li key={member.id}>
                  <span className="member-avatar" style={{ background: member.color }}>
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="member-name">
                    {member.name}
                    {member.id === room.hostId && <IconCrown size={13} />}
                  </span>
                  {member.isHost && <span className="badge done">Host</span>}
                </li>
              ))}
            </ul>
          </section>

          <section className="panel room-chat-panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconMessageSquare size={18} />
                </div>
                <h2>Obrolan ruang</h2>
              </div>
            </div>
            <div className="room-chat-messages">
              {room.messages.map((message) => (
                <div
                  key={message.id}
                  className={`room-chat-message${message.system ? ' system' : ''}${
                    message.participantId === room.hostId ? ' host' : ''
                  }`}
                >
                  {!message.system && (
                    <div className="room-chat-meta">
                      <strong>{message.name}</strong>
                      <span>{formatChatTime(message.createdAt)}</span>
                    </div>
                  )}
                  <p>{message.text}</p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form className="room-chat-form" onSubmit={handleChatSubmit}>
              <input
                value={chatText}
                onChange={(event) => setChatText(event.target.value)}
                maxLength={500}
                placeholder="Tulis pesan untuk teman-teman..."
                aria-label="Pesan obrolan ruang"
              />
              <button type="submit" className="btn primary icon-only" disabled={!chatText.trim()} aria-label="Kirim pesan">
                <IconSend size={16} />
              </button>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}
