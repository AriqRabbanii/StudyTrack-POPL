import PageHeader from '../../components/PageHeader';
import {
  IconAlertTriangle,
  IconBookOpen,
  IconCalendar,
  IconCheckCircle,
  IconCloud,
  IconDownload,
  IconExternalLink,
  IconKey,
  IconLink,
  IconPlug,
  IconRefresh,
  IconTrash,
} from '../../components/icons';
import type {
  IntegrationPreview,
  IntegrationProvider,
  SavedIntegration,
} from '../../types';
import { DAY_NAMES } from '../../utils/date';

interface IntegrationsViewProps {
  providers: IntegrationProvider[];
  selectedProvider: IntegrationProvider | null;
  config: Record<string, string>;
  preview: IntegrationPreview | null;
  saved: SavedIntegration[];
  loadingProviders: boolean;
  loadingSaved: boolean;
  busy: string | null;
  error: string | null;
  success: string | null;
  isLoggedIn: boolean;
  onSelectProvider: (id: string) => void;
  onConfigChange: (key: string, value: string) => void;
  onPreview: () => void;
  onImportLocal: () => void;
  onSaveCloud: () => void;
  onSyncSaved: (item: SavedIntegration) => void;
  onDeleteSaved: (item: SavedIntegration) => void;
  onExport: () => void;
  onClearFeedback: () => void;
}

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

export default function IntegrationsView(props: IntegrationsViewProps) {
  const {
    providers,
    selectedProvider,
    config,
    preview,
    saved,
    loadingProviders,
    loadingSaved,
    busy,
    error,
    success,
    isLoggedIn,
    onSelectProvider,
    onConfigChange,
    onPreview,
    onImportLocal,
    onSaveCloud,
    onSyncSaved,
    onDeleteSaved,
    onExport,
    onClearFeedback,
  } = props;

  return (
    <>
      <PageHeader
        title="Integrasi Kalender & LMS"
        subtitle="Hubungkan jadwal kuliah dan tugas dari Google Calendar, Moodle, Canvas, atau kalender iCal kampus."
        badge={
          <span className="chip">
            <IconPlug size={13} /> Adapter Pattern
          </span>
        }
        action={
          <button type="button" className="btn secondary" onClick={onExport}>
            <IconDownload size={16} /> Ekspor .ics
          </button>
        }
      />

      {error && (
        <div className="notice error">
          <IconAlertTriangle size={16} />
          <span>{error}</span>
          <button type="button" className="btn ghost sm" onClick={onClearFeedback}>
            Tutup
          </button>
        </div>
      )}
      {success && (
        <div className="notice success">
          <IconCheckCircle size={16} />
          <span>{success}</span>
          <button type="button" className="btn ghost sm" onClick={onClearFeedback}>
            Tutup
          </button>
        </div>
      )}

      {!isLoggedIn && (
        <div className="notice warning">
          <IconCloud size={16} />
          <span>
            Mode lokal: kamu tetap bisa pratinjau dan mengimpor data, tetapi integrasi tersimpan &
            sinkron otomatis antar perangkat membutuhkan akun cloud.
          </span>
        </div>
      )}

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <div className="panel-icon">
              <IconPlug size={18} />
            </div>
            <h2>Pilih penyedia</h2>
          </div>
          <span className="chip">{providers.length} adapter tersedia</span>
        </div>

        {loadingProviders ? (
          <p className="muted">Memuat adapter integrasi...</p>
        ) : (
          <div className="integration-provider-grid">
            {providers.map((provider) => (
              <button
                key={provider.id}
                type="button"
                className={`integration-provider-card${selectedProvider?.id === provider.id ? ' active' : ''}`}
                onClick={() => onSelectProvider(provider.id)}
              >
                <span className={`integration-icon ${provider.category}`}>
                  {provider.category === 'calendar' ? <IconCalendar size={20} /> : <IconBookOpen size={20} />}
                </span>
                <span className="integration-provider-info">
                  <strong>{provider.name}</strong>
                  <small>{provider.description}</small>
                  <span className="integration-tag">{provider.category === 'calendar' ? 'Kalender' : 'LMS'}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {selectedProvider && (
        <div className="two-col integration-config-grid">
          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconKey size={18} />
                </div>
                <h2>Konfigurasi {selectedProvider.name}</h2>
              </div>
              {selectedProvider.docsUrl && (
                <a
                  className="btn ghost sm"
                  href={selectedProvider.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <IconExternalLink size={14} /> Dokumentasi
                </a>
              )}
            </div>

            <div className="field-stack">
              {selectedProvider.fields.map((field) => (
                <label key={field.key} className="field">
                  <span>
                    {field.label}
                    {field.required && <span className="required-mark"> *</span>}
                  </span>
                  <input
                    type={field.type === 'number' ? 'number' : field.type === 'password' ? 'password' : 'text'}
                    value={config[field.key] ?? ''}
                    placeholder={field.placeholder}
                    autoComplete="off"
                    onChange={(event) => onConfigChange(field.key, event.target.value)}
                  />
                  {field.help && <small className="field-help">{field.help}</small>}
                </label>
              ))}
            </div>

            <div className="integration-actions">
              <button type="button" className="btn primary" onClick={onPreview} disabled={busy !== null}>
                <IconRefresh size={16} /> {busy === 'preview' ? 'Mengambil data...' : 'Tes & Pratinjau'}
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={onImportLocal}
                disabled={!preview || busy !== null}
              >
                <IconDownload size={16} /> Impor ke perangkat
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={onSaveCloud}
                disabled={!isLoggedIn || busy !== null}
                title={isLoggedIn ? undefined : 'Masuk ke akun cloud terlebih dahulu'}
              >
                <IconCloud size={16} /> {busy === 'save' ? 'Menyimpan...' : 'Simpan & impor ke cloud'}
              </button>
            </div>
            {!isLoggedIn && (
              <p className="muted" style={{ fontSize: '0.82rem', marginTop: 8 }}>
                Tombol cloud nonaktif karena kamu belum masuk. Impor perangkat tetap tersedia.
              </p>
            )}
          </section>

          <section className="panel">
            <div className="panel-header">
              <div className="panel-title-group">
                <div className="panel-icon">
                  <IconLink size={18} />
                </div>
                <h2>Pratinjau data</h2>
              </div>
              {preview && <span className="chip">{preview.counts.courses + preview.counts.tasks} item</span>}
            </div>

            {!preview ? (
              <div className="empty" style={{ padding: '26px 0' }}>
                <p className="empty-title">Belum ada pratinjau</p>
                <p className="empty-hint">Isi konfigurasi lalu klik “Tes &amp; Pratinjau”.</p>
              </div>
            ) : (
              <>
                <p className="muted" style={{ marginBottom: 10 }}>
                  {preview.sourceLabel} · diambil {formatDateTime(preview.fetchedAt)}
                </p>
                {preview.warnings.length > 0 && (
                  <div className="notice warning compact">
                    <IconAlertTriangle size={14} />
                    <div>
                      {preview.warnings.map((warning) => (
                        <p key={warning}>{warning}</p>
                      ))}
                    </div>
                  </div>
                )}
                <div className="integration-preview-grid">
                  <div>
                    <h3>Jadwal kuliah ({preview.courses.length})</h3>
                    <div className="integration-preview-list">
                      {preview.courses.length === 0 ? (
                        <p className="muted">Tidak ada jadwal berulang.</p>
                      ) : (
                        preview.courses.map((course) => (
                          <div key={course.externalId} className="integration-preview-item">
                            <strong>{course.name}</strong>
                            <span>
                              {DAY_NAMES[course.day]} {course.start}–{course.end}
                              {course.room ? ` · ${course.room}` : ''}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <div>
                    <h3>Tugas ({preview.tasks.length})</h3>
                    <div className="integration-preview-list">
                      {preview.tasks.length === 0 ? (
                        <p className="muted">Tidak ada tugas ditemukan.</p>
                      ) : (
                        preview.tasks.map((task) => (
                          <div key={task.externalId} className="integration-preview-item">
                            <strong>{task.title}</strong>
                            <span>
                              {task.courseName ? `${task.courseName} · ` : ''}
                              Deadline {task.deadline} · {task.priority ?? 'sedang'}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <div className="panel-icon">
              <IconCloud size={18} />
            </div>
            <h2>Integrasi tersimpan</h2>
          </div>
          <span className="chip">{saved.length} koneksi</span>
        </div>

        {!isLoggedIn ? (
          <p className="muted">
            Masuk ke akun cloud untuk menyimpan koneksi dan menjalankan sinkronisasi otomatis.
          </p>
        ) : loadingSaved ? (
          <p className="muted">Memuat integrasi tersimpan...</p>
        ) : saved.length === 0 ? (
          <div className="empty" style={{ padding: '20px 0' }}>
            <p className="empty-title">Belum ada integrasi tersimpan</p>
            <p className="empty-hint">Pilih penyedia di atas, isi konfigurasi, lalu simpan ke cloud.</p>
          </div>
        ) : (
          <div className="saved-integration-list">
            {saved.map((item) => (
              <div key={item.id} className="saved-integration-item">
                <span className={`integration-icon ${item.category}`}>
                  {item.category === 'calendar' ? <IconCalendar size={18} /> : <IconBookOpen size={18} />}
                </span>
                <div className="saved-integration-info">
                  <strong>{item.name}</strong>
                  <span className="muted">
                    {item.providerName} · sinkron terakhir {formatDateTime(item.lastSyncAt)}
                  </span>
                  <span className={`badge ${item.lastStatus === 'error' ? 'late' : item.lastStatus === 'ok' ? 'done' : 'soon'}`}>
                    {item.lastStatus === 'error' ? 'Error' : item.lastStatus === 'ok' ? 'Aktif' : 'Belum disinkronkan'}
                  </span>
                  {item.lastMessage && <small className="muted">{item.lastMessage}</small>}
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn secondary sm"
                    onClick={() => onSyncSaved(item)}
                    disabled={busy !== null}
                  >
                    <IconRefresh size={14} /> {busy === item.id ? 'Sinkron...' : 'Sinkronkan'}
                  </button>
                  <button
                    type="button"
                    className="btn danger-btn sm icon-only"
                    onClick={() => onDeleteSaved(item)}
                    disabled={busy !== null}
                    aria-label={`Hapus integrasi ${item.name}`}
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel integration-explainer">
        <h2>Bagaimana adapter bekerja?</h2>
        <div className="integration-flow">
          <div>
            <span className="integration-flow-step">1</span>
            <p><strong>Adapter</strong> menyeragamkan format Google Calendar/iCal, Moodle, dan Canvas.</p>
          </div>
          <div>
            <span className="integration-flow-step">2</span>
            <p><strong>Normalisasi</strong> memetakan event menjadi Course dan assignment menjadi Task.</p>
          </div>
          <div>
            <span className="integration-flow-step">3</span>
            <p><strong>Upsert</strong> mencocokkan <code>source + externalId</code> agar impor berulang tidak membuat duplikat.</p>
          </div>
          <div>
            <span className="integration-flow-step">4</span>
            <p><strong>Ekspor .ics</strong> memungkinkan jadwal StudyTrack dibuka di aplikasi kalender lain.</p>
          </div>
        </div>
      </section>
    </>
  );
}
