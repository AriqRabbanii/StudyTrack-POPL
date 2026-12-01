import type { FormEvent } from 'react';
import PageHeader from '../../components/PageHeader';
import {
  IconAlertTriangle,
  IconBellRing,
  IconCheckCircle,
  IconCloud,
  IconCloudOff,
  IconDownload,
  IconKey,
  IconLogOut,
  IconMonitor,
  IconRefresh,
  IconSettings,
  IconSmartphone,
} from '../../components/icons';
import type { CloudSyncState, ReminderPreferences } from '../../types';
import type { NotificationStatus } from '../../services/NotificationService';
import type { useCloudSync } from '../../hooks/useCloudSync';
import type { usePwaInstall } from '../../hooks/usePwaInstall';
import type { useReminderCenter } from '../../hooks/useReminderCenter';

type CloudHook = ReturnType<typeof useCloudSync>;
type ReminderHook = ReturnType<typeof useReminderCenter>;
type PwaHook = ReturnType<typeof usePwaInstall>;

interface SettingsViewProps {
  cloud: CloudHook;
  reminders: ReminderHook;
  pwa: PwaHook;
  counts: { courses: number; tasks: number; sessions: number; minutes: number };
  version: number;
  authMode: 'login' | 'register';
  name: string;
  email: string;
  password: string;
  authBusy: boolean;
  authError: string | null;
  syncBusy: boolean;
  form: Omit<ReminderPreferences, 'updatedAt'>;
  onAuthModeChange: (mode: 'login' | 'register') => void;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onAuthSubmit: (event: FormEvent) => void;
  onSync: () => void;
  onLogout: () => void;
  onFormChange: (patch: Partial<Omit<ReminderPreferences, 'updatedAt'>>) => void;
  onLeadHoursChange: (key: 'tinggi' | 'sedang' | 'rendah', value: number) => void;
  onSaveReminders: () => void;
}

const STATUS_LABEL: Record<CloudSyncState['status'], string> = {
  local: 'Mode lokal',
  connecting: 'Menghubungkan...',
  syncing: 'Menyinkronkan...',
  synced: 'Tersinkron',
  error: 'Gagal sinkron',
  offline: 'Offline',
};

function formatDateTime(value: string | null): string {
  if (!value) return 'Belum pernah';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function permissionLabel(status: NotificationStatus): string {
  if (!status.supported) return 'Tidak didukung browser';
  if (status.permission === 'granted') return 'Diizinkan';
  if (status.permission === 'denied') return 'Diblokir';
  if (status.permission === 'default') return 'Belum diminta';
  return 'Tidak didukung';
}

export default function SettingsView(props: SettingsViewProps) {
  const {
    cloud,
    reminders,
    pwa,
    counts,
    version,
    authMode,
    name,
    email,
    password,
    authBusy,
    authError,
    syncBusy,
    form,
    onAuthModeChange,
    onNameChange,
    onEmailChange,
    onPasswordChange,
    onAuthSubmit,
    onSync,
    onLogout,
    onFormChange,
    onLeadHoursChange,
    onSaveReminders,
  } = props;

  const statusClass =
    cloud.status === 'synced'
      ? 'chip-online'
      : cloud.status === 'error'
        ? 'chip-danger'
        : cloud.status === 'syncing' || cloud.status === 'connecting' || cloud.pendingChanges
          ? 'chip-warning'
          : '';

  return (
    <>
      <PageHeader
        title="Pengaturan"
        subtitle="Kelola akun cloud, sinkronisasi multi-device, PWA, dan pengingat cerdas StudyTrack."
        badge={
          <span className="chip">
            <IconSettings size={13} /> Pusat kendali
          </span>
        }
      />

      {(cloud.lastError || authError || reminders.error) && (
        <div className="notice error">
          <IconAlertTriangle size={16} />
          <span>{authError ?? reminders.error ?? cloud.lastError}</span>
        </div>
      )}
      {reminders.message && (
        <div className="notice success">
          <IconCheckCircle size={16} />
          <span>{reminders.message}</span>
        </div>
      )}

      <div className="two-col settings-top-grid">
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconCloud size={18} />
              </div>
              <h2>Akun & Sinkronisasi Cloud</h2>
            </div>
            <span className={`chip ${statusClass}`}>{STATUS_LABEL[cloud.status]}</span>
          </div>

          {!cloud.user ? (
            <>
              <p className="muted" style={{ marginBottom: 12 }}>
                Data tetap tersimpan di browser tanpa akun. Masuk atau daftar untuk menyinkronkan
                jadwal, tugas, dan sesi Pomodoro ke semua perangkat.
              </p>
              <div className="segmented-control" role="tablist" aria-label="Mode autentikasi">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  className={authMode === 'login' ? 'active' : ''}
                  onClick={() => onAuthModeChange('login')}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  className={authMode === 'register' ? 'active' : ''}
                  onClick={() => onAuthModeChange('register')}
                >
                  Daftar
                </button>
              </div>
              <form onSubmit={onAuthSubmit} className="field-stack">
                {authMode === 'register' && (
                  <label className="field">
                    <span>Nama lengkap</span>
                    <input
                      value={name}
                      onChange={(event) => onNameChange(event.target.value)}
                      placeholder="Nama kamu"
                      required
                      minLength={2}
                      maxLength={80}
                      autoComplete="name"
                    />
                  </label>
                )}
                <label className="field">
                  <span>Email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => onEmailChange(event.target.value)}
                    placeholder="nama@email.com"
                    required
                    autoComplete="email"
                  />
                </label>
                <label className="field">
                  <span>Password</span>
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => onPasswordChange(event.target.value)}
                    placeholder={authMode === 'register' ? 'Minimal 8 karakter' : 'Password'}
                    required
                    minLength={authMode === 'register' ? 8 : 1}
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  />
                </label>
                <button type="submit" className="btn primary" disabled={authBusy}>
                  <IconKey size={16} />{' '}
                  {authBusy
                    ? 'Memproses...'
                    : authMode === 'register'
                      ? 'Buat akun & sinkronkan'
                      : 'Masuk & sinkronkan'}
                </button>
              </form>
              <p className="muted" style={{ fontSize: '0.8rem', marginTop: 10 }}>
                Data lokal yang sudah ada akan digabungkan dengan data cloud saat pertama kali masuk.
              </p>
            </>
          ) : (
            <>
              <div className="profile-row">
                <span className="profile-avatar">{cloud.user.name.slice(0, 1).toUpperCase()}</span>
                <div>
                  <strong>{cloud.user.name}</strong>
                  <p className="muted">{cloud.user.email}</p>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>
                    Workspace: {cloud.workspace?.name ?? '-'} · role {cloud.workspace?.role ?? '-'}
                  </span>
                </div>
              </div>

              <div className="settings-stat-grid">
                <div>
                  <span className="muted">Sinkron terakhir</span>
                  <strong>{formatDateTime(cloud.lastSyncedAt)}</strong>
                </div>
                <div>
                  <span className="muted">Revisi cloud</span>
                  <strong>#{cloud.workspace?.revision ?? 0}</strong>
                </div>
                <div>
                  <span className="muted">Perubahan tertunda</span>
                  <strong>{cloud.pendingChanges ? 'Ada' : 'Tidak ada'}</strong>
                </div>
                <div>
                  <span className="muted">Koneksi</span>
                  <strong>{cloud.online ? 'Online' : 'Offline'}</strong>
                </div>
              </div>

              <div className="integration-actions" style={{ marginTop: 14 }}>
                <button type="button" className="btn primary" onClick={onSync} disabled={syncBusy}>
                  <IconRefresh size={16} /> {syncBusy ? 'Menyinkronkan...' : 'Sinkronkan sekarang'}
                </button>
                <button type="button" className="btn danger-btn" onClick={onLogout}>
                  <IconLogOut size={16} /> Keluar
                </button>
              </div>
              <p className="muted" style={{ fontSize: '0.8rem', marginTop: 10 }}>
                <IconCloud size={13} /> Setiap perubahan disimpan lokal dulu, lalu dikirim ke cloud
                otomatis (debounce 1,5 detik + interval 30 detik).
              </p>
            </>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconSmartphone size={18} />
              </div>
              <h2>Aplikasi PWA</h2>
            </div>
            <span className={`chip ${pwa.installed ? 'chip-online' : ''}`}>
              {pwa.installed ? 'Terpasang' : 'Browser'}
            </span>
          </div>

          <div className="pwa-illustration">
            <IconMonitor size={26} />
            <div>
              <strong>StudyTrack di homescreen</strong>
              <p className="muted">
                Instal sebagai aplikasi, akses offline untuk data yang sudah dimuat, dan terima push
                notification.
              </p>
            </div>
          </div>

          {pwa.canInstall ? (
            <button type="button" className="btn primary" onClick={() => void pwa.install()}>
              <IconDownload size={16} /> Instal aplikasi
            </button>
          ) : pwa.installed ? (
            <div className="notice success compact">
              <IconCheckCircle size={14} />
              <span>Aplikasi sudah berjalan dalam mode standalone.</span>
            </div>
          ) : (
            <p className="muted" style={{ fontSize: '0.85rem' }}>
              {pwa.isIos
                ? 'Di iPhone/iPad: buka menu Share Safari → “Add to Home Screen”.'
                : 'Tombol instal muncul di Chrome/Edge setelah persyaratan PWA terpenuhi. Jika belum, gunakan menu browser → “Install app”.'}
            </p>
          )}

          <div className="settings-divider" />

          <h3>Notifikasi</h3>
          <div className="settings-stat-grid" style={{ marginTop: 10 }}>
            <div>
              <span className="muted">Izin browser</span>
              <strong>{permissionLabel(reminders.status)}</strong>
            </div>
            <div>
              <span className="muted">Push server</span>
              <strong>{reminders.status.pushConfigured ? 'Siap' : 'Belum siap'}</strong>
            </div>
            <div>
              <span className="muted">Perangkat terdaftar</span>
              <strong>{reminders.status.subscriptions}</strong>
            </div>
            <div>
              <span className="muted">Status</span>
              <strong>{reminders.status.subscribed ? 'Push aktif' : 'Lokal / nonaktif'}</strong>
            </div>
          </div>

          <div className="integration-actions" style={{ marginTop: 12 }}>
            {reminders.status.subscribed ? (
              <button
                type="button"
                className="btn secondary"
                onClick={() => void reminders.disablePush()}
                disabled={reminders.busy}
              >
                <IconCloudOff size={16} /> Matikan push
              </button>
            ) : (
              <button
                type="button"
                className="btn primary"
                onClick={() => void reminders.enablePush()}
                disabled={reminders.busy || !cloud.user}
                title={cloud.user ? undefined : 'Masuk ke akun cloud untuk push lintas perangkat'}
              >
                <IconBellRing size={16} /> {reminders.busy ? 'Memproses...' : 'Aktifkan push'}
              </button>
            )}
            <button
              type="button"
              className="btn secondary"
              onClick={() => void reminders.sendTest()}
              disabled={reminders.busy}
            >
              <IconBellRing size={16} /> Tes notifikasi
            </button>
          </div>
          {!cloud.user && (
            <p className="muted" style={{ fontSize: '0.8rem', marginTop: 8 }}>
              Push lintas perangkat membutuhkan akun cloud. Tanpa login, pengingat lokal tetap
              berjalan selama tab terbuka.
            </p>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <div className="panel-icon">
              <IconBellRing size={18} />
            </div>
            <h2>Pengingat cerdas</h2>
          </div>
          <span className={`chip ${form.enabled ? 'chip-online' : ''}`}>
            {form.enabled ? 'Aktif' : 'Nonaktif'}
          </span>
        </div>

        <div className="reminder-toggle-row">
          <label className="switch-row">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(event) => onFormChange({ enabled: event.target.checked })}
            />
            <span className="switch-track" />
            <span>Aktifkan pengingat otomatis</span>
          </label>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            Zona waktu: {form.timeZone}
          </span>
        </div>

        <div className="reminder-grid">
          <fieldset className="reminder-fieldset">
            <legend>Ambang deadline tugas (jam)</legend>
            <div className="field-row">
              <label className="field">
                <span>Prioritas tinggi</span>
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={form.taskLeadHours.tinggi}
                  onChange={(event) => onLeadHoursChange('tinggi', Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span>Sedang</span>
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={form.taskLeadHours.sedang}
                  onChange={(event) => onLeadHoursChange('sedang', Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span>Rendah</span>
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={form.taskLeadHours.rendah}
                  onChange={(event) => onLeadHoursChange('rendah', Number(event.target.value))}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="reminder-fieldset">
            <legend>Kuliah & jam tenang</legend>
            <div className="field-row">
              <label className="field">
                <span>Pengingat sebelum kuliah (menit)</span>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={form.classLeadMinutes}
                  onChange={(event) => onFormChange({ classLeadMinutes: Number(event.target.value) })}
                />
              </label>
              <label className="field">
                <span>Jam tenang mulai</span>
                <input
                  type="time"
                  value={form.quietStart}
                  onChange={(event) => onFormChange({ quietStart: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Jam tenang selesai</span>
                <input
                  type="time"
                  value={form.quietEnd}
                  onChange={(event) => onFormChange({ quietEnd: event.target.value })}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="reminder-fieldset">
            <legend>Ringkasan harian</legend>
            <label className="switch-row compact">
              <input
                type="checkbox"
                checked={form.dailySummary}
                onChange={(event) => onFormChange({ dailySummary: event.target.checked })}
              />
              <span className="switch-track" />
              <span>Kirim ringkasan belajar</span>
            </label>
            <div className="field-row">
              <label className="field">
                <span>Jam kirim</span>
                <input
                  type="time"
                  value={form.dailySummaryTime}
                  onChange={(event) => onFormChange({ dailySummaryTime: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Target harian (menit)</span>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={form.dailyGoalMinutes}
                  onChange={(event) => onFormChange({ dailyGoalMinutes: Number(event.target.value) })}
                />
              </label>
            </div>
          </fieldset>
        </div>

        <div className="integration-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn primary" onClick={onSaveReminders} disabled={reminders.busy}>
            <IconCheckCircle size={16} /> Simpan preferensi
          </button>
        </div>
        <p className="muted" style={{ fontSize: '0.8rem', marginTop: 8 }}>
          Pengingat lokal dicek tiap menit saat aplikasi terbuka. Push server dicek tiap menit dan
          hanya mengirim satu pengingat per item per hari.
        </p>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <div className="panel-icon">
              <IconCloud size={18} />
            </div>
            <h2>Hybrid storage</h2>
          </div>
          <span className="chip">localStorage + cloud</span>
        </div>
        <div className="settings-stat-grid">
          <div>
            <span className="muted">Mata kuliah lokal</span>
            <strong>{counts.courses}</strong>
          </div>
          <div>
            <span className="muted">Tugas lokal</span>
            <strong>{counts.tasks}</strong>
          </div>
          <div>
            <span className="muted">Sesi Pomodoro</span>
            <strong>{counts.sessions}</strong>
          </div>
          <div>
            <span className="muted">Total menit belajar</span>
            <strong>{counts.minutes}</strong>
          </div>
        </div>
        <p className="muted" style={{ marginTop: 10, fontSize: '0.85rem' }}>
          Data ditulis ke localStorage lebih dulu agar aplikasi tetap responsif/offline. Saat online,
          snapshot dikirim ke server dan digabungkan per entitas menggunakan <code>updatedAt</code>;
          penghapusan memakai tombstone agar tidak “hidup lagi” di perangkat lain.
        </p>
        <p className="muted" style={{ fontSize: '0.78rem' }}>
          Versi data lokal: {version} perubahan terdeteksi pada sesi ini.
        </p>
      </section>
    </>
  );
}
