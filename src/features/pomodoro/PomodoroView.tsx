import { useEffect, useRef, useState } from 'react';
import PageHeader from '../../components/PageHeader';
import {
  IconFlame,
  IconMaximize,
  IconMinimize,
  IconPause,
  IconPlay,
  IconRotateCcw,
  IconSparkles,
  IconTasks,
  IconTimer,
  IconVolume,
  IconVolumeX,
} from '../../components/icons';
import type { PomodoroMode, PomodoroSettings, Task } from '../../types';

interface PomodoroViewProps {
  mode: PomodoroMode;
  running: boolean;
  remaining: number;
  total: number;
  settings: PomodoroSettings;
  taskId: string | null;
  tasks: Task[];
  todayMinutes: number;
  todaySessions: number;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSwitchMode: (mode: PomodoroMode) => void;
  onTaskChange: (taskId: string | null) => void;
  onSettingsChange: (changes: Partial<PomodoroSettings>) => void;
}

function formatClock(seconds: number): string {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function playCompletionChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const startTime = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.18, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.35);
    });
  } catch {
    // Audio context may require prior user interaction
  }
}

export default function PomodoroView(props: PomodoroViewProps) {
  const {
    mode,
    running,
    remaining,
    total,
    settings,
    taskId,
    tasks,
    todayMinutes,
    todaySessions,
    onStart,
    onPause,
    onReset,
    onSwitchMode,
    onTaskChange,
    onSettingsChange,
  } = props;

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const prevRemaining = useRef(remaining);

  // Sound alert on completion
  useEffect(() => {
    if (prevRemaining.current > 0 && remaining === 0 && soundEnabled) {
      playCompletionChime();
    }
    prevRemaining.current = remaining;
  }, [remaining, soundEnabled]);

  // Circular progress calculations
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = total > 0 ? (total - remaining) / total : 0;
  const strokeDashoffset = circumference - (1 - progressRatio) * circumference;

  const currentTask = tasks.find((t) => t.id === taskId);

  return (
    <>
      {!zenMode && (
        <PageHeader
          title="Pomodoro Timer"
          subtitle="Tingkatkan fokus belajar dengan teknik interval Pomodoro. Tiap sesi otomatis tercatat ke grafik progres."
          badge={
            <span className="chip">
              <IconSparkles size={13} style={{ display: 'inline', marginRight: '4px' }} />
              Fokus
            </span>
          }
        />
      )}

      {/* Main Timer Display */}
      <section className={`timer-container ${mode}`}>
        {/* Zen Mode & Audio Controls */}
        <div style={{ position: 'absolute', top: '18px', right: '18px', display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="timer-zen-btn"
            onClick={() => setSoundEnabled((v) => !v)}
            title={soundEnabled ? 'Matikan suara bel' : 'Aktifkan suara bel'}
            aria-label="Toggle suara timer"
          >
            {soundEnabled ? <IconVolume size={18} /> : <IconVolumeX size={18} />}
          </button>
          <button
            type="button"
            className="timer-zen-btn"
            onClick={() => setZenMode((v) => !v)}
            title={zenMode ? 'Keluar dari Zen Mode' : 'Mode Layar Penuh Fokus (Zen Mode)'}
            aria-label="Toggle zen mode"
          >
            {zenMode ? <IconMinimize size={18} /> : <IconMaximize size={18} />}
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="mode-tabs" role="tablist" aria-label="Mode timer">
          {(['fokus', 'istirahat'] as PomodoroMode[]).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={`mode-tab${mode === m ? ' active' : ''}`}
              onClick={() => onSwitchMode(m)}
            >
              {m === 'fokus' ? '⚡ Sesi Fokus' : '☕ Istirahat'}
            </button>
          ))}
        </div>

        {/* Circular Clock Display */}
        <div className="clock-display-wrap">
          <svg className="clock-svg-ring" viewBox="0 0 280 280">
            <circle
              className="clock-circle-bg"
              cx="140"
              cy="140"
              r={radius}
              strokeWidth="10"
              fill="transparent"
            />
            <circle
              className="clock-circle-fg"
              cx="140"
              cy="140"
              r={radius}
              strokeWidth="10"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <div className="clock-inner-content">
            <div className="clock" role="timer" aria-live="off">
              {formatClock(remaining)}
            </div>
            <span className="clock-subtext">
              {mode === 'fokus' ? (running ? 'Sedang Fokus...' : 'Siap Mulai') : 'Waktu Santai'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="timer-actions">
          {running ? (
            <button
              type="button"
              className="btn primary timer-main-btn"
              onClick={onPause}
              aria-label="Jeda timer"
            >
              <IconPause size={20} /> Jeda
            </button>
          ) : (
            <button
              type="button"
              className="btn primary timer-main-btn"
              onClick={onStart}
              aria-label="Mulai timer"
            >
              <IconPlay size={20} /> {remaining < total ? 'Lanjutkan' : 'Mulai Fokus'}
            </button>
          )}

          <button
            type="button"
            className="btn ghost large"
            onClick={onReset}
            style={{ color: '#ffffff', borderColor: 'rgba(255, 255, 255, 0.3)' }}
            aria-label="Reset timer"
          >
            <IconRotateCcw size={18} /> Reset
          </button>
        </div>

        {/* Associated Task Picker */}
        <div className="task-picker-wrapper">
          <label className="field task-picker">
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <IconTasks size={15} /> Tugas yang sedang dikerjakan:
            </span>
            <select
              value={taskId ?? ''}
              onChange={(e) => onTaskChange(e.target.value || null)}
            >
              <option value="">Belajar Umum (Tanpa Tugas Khusus)</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        {currentTask && (
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              padding: '6px 14px',
              borderRadius: '999px',
              fontSize: '0.84rem',
              color: '#c7d2fe',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>Target: <strong>{currentTask.title}</strong></span>
          </div>
        )}
      </section>

      {/* Preset and Settings Panels */}
      {!zenMode && (
        <div className="two-col">
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconFlame size={18} />
                </div>
                <h2>Pencapaian Hari Ini</h2>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '28px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div>
                <p className="metric-value" style={{ fontSize: '2.4rem' }}>{todayMinutes}</p>
                <p className="muted" style={{ fontSize: '0.88rem' }}>Total menit fokus</p>
              </div>
              <div style={{ height: '40px', width: '1px', background: 'var(--line)' }} />
              <div>
                <p className="metric-value" style={{ fontSize: '2.4rem' }}>{todaySessions}</p>
                <p className="muted" style={{ fontSize: '0.88rem' }}>Sesi selesai</p>
              </div>
            </div>
            <p className="muted" style={{ fontSize: '0.85rem' }}>
              💡 Setiap kali sesi fokus berdurasi selesai, data waktu akan otomatis ditambahkan ke statistik mingguan.
            </p>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconTimer size={18} />
                </div>
                <h2>Pengaturan Durasi</h2>
              </div>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Fokus (Menit)</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={settings.focusMinutes}
                  onChange={(e) => onSettingsChange({ focusMinutes: Number(e.target.value) })}
                />
              </label>

              <label className="field">
                <span>Istirahat (Menit)</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={settings.breakMinutes}
                  onChange={(e) => onSettingsChange({ breakMinutes: Number(e.target.value) })}
                />
              </label>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)', width: '100%' }}>Preset Cepat:</span>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => onSettingsChange({ focusMinutes: 25, breakMinutes: 5 })}
              >
                25m / 5m (Standar)
              </button>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => onSettingsChange({ focusMinutes: 50, breakMinutes: 10 })}
              >
                50m / 10m (Deep Work)
              </button>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => onSettingsChange({ focusMinutes: 15, breakMinutes: 3 })}
              >
                15m / 3m (Sprint)
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
