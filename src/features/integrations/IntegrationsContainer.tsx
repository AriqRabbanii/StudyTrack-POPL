import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCloudSync } from '../../hooks/useCloudSync';
import { integrationService } from '../../services/IntegrationService';
import { scheduleService, taskService } from '../../services';
import type {
  IntegrationPreview,
  IntegrationProvider,
  SavedIntegration,
} from '../../types';
import { buildStudyTrackIcs, downloadIcs } from '../../utils/ics';
import IntegrationsView from './IntegrationsView';

export default function IntegrationsContainer() {
  const cloud = useCloudSync();
  const [providers, setProviders] = useState<IntegrationProvider[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [config, setConfig] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<IntegrationPreview | null>(null);
  const [saved, setSaved] = useState<SavedIntegration[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    setLoadingProviders(true);
    try {
      const result = await integrationService.getProviders();
      setProviders(result);
      setSelectedId((current) => current ?? result[0]?.id ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar integrasi.');
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  const loadSaved = useCallback(async () => {
    if (!cloud.user) {
      setSaved([]);
      return;
    }
    setLoadingSaved(true);
    try {
      const result = await integrationService.listSaved();
      setSaved(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat integrasi tersimpan.');
    } finally {
      setLoadingSaved(false);
    }
  }, [cloud.user]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const selectedProvider = useMemo(
    () => providers.find((provider) => provider.id === selectedId) ?? null,
    [providers, selectedId],
  );

  const selectProvider = (id: string) => {
    setSelectedId(id);
    setConfig({});
    setPreview(null);
    setError(null);
    setSuccess(null);
  };

  const updateConfig = (key: string, value: string) => {
    setConfig((current) => ({ ...current, [key]: value }));
    setPreview(null);
  };

  const validate = (provider: IntegrationProvider): boolean => {
    for (const field of provider.fields) {
      if (field.required && !String(config[field.key] ?? '').trim()) {
        setError(`${field.label} wajib diisi.`);
        return false;
      }
    }
    return true;
  };

  const handlePreview = async () => {
    if (!selectedProvider || !validate(selectedProvider)) return;
    setBusy('preview');
    setError(null);
    setSuccess(null);
    try {
      const result = await integrationService.preview(selectedProvider.id, config);
      setPreview(result);
      setSuccess(
        `Berhasil membaca ${result.counts.courses} jadwal dan ${result.counts.tasks} tugas.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengambil data.');
    } finally {
      setBusy(null);
    }
  };

  const handleImportLocal = () => {
    if (!preview) return;
    setError(null);
    const result = integrationService.importLocally(preview);
    setSuccess(
      `Impor lokal selesai: ${result.coursesAdded} jadwal baru, ${result.tasksAdded} tugas baru${
        result.skipped > 0 ? `, ${result.skipped} duplikat dilewati` : ''
      }.`,
    );
  };

  const handleSaveCloud = async () => {
    if (!selectedProvider || !validate(selectedProvider)) return;
    if (!cloud.user) {
      setError('Masuk ke akun cloud terlebih dahulu untuk menyimpan integrasi.');
      return;
    }
    setBusy('save');
    setError(null);
    setSuccess(null);
    try {
      const label = config.prefix?.trim() || selectedProvider.name;
      const created = await integrationService.save(selectedProvider.id, label, config);
      await integrationService.sync(created.integration.id);
      await cloud.syncNow();
      await loadSaved();
      setSuccess(
        `Integrasi "${created.integration.name}" disimpan dan datanya sudah diimpor ke cloud.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan integrasi.');
    } finally {
      setBusy(null);
    }
  };

  const handleSyncSaved = async (item: SavedIntegration) => {
    setBusy(item.id);
    setError(null);
    setSuccess(null);
    try {
      const result = await integrationService.sync(item.id);
      await cloud.syncNow();
      await loadSaved();
      setSuccess(
        `Sinkronisasi "${item.name}" selesai: ${
          result.imported.coursesAdded + result.imported.coursesUpdated
        } jadwal, ${result.imported.tasksAdded + result.imported.tasksUpdated} tugas.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyinkronkan integrasi.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteSaved = async (item: SavedIntegration) => {
    setBusy(item.id);
    setError(null);
    try {
      await integrationService.remove(item.id);
      await loadSaved();
      setSuccess(`Integrasi "${item.name}" dihapus. Data yang sudah diimpor tetap tersimpan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus integrasi.');
    } finally {
      setBusy(null);
    }
  };

  const handleExport = () => {
    const content = buildStudyTrackIcs(scheduleService.getAll(), taskService.getAll());
    const date = new Date().toISOString().slice(0, 10);
    downloadIcs(`studytrack-${date}.ics`, content);
    setSuccess('File .ics berhasil dibuat. Impor ke Google Calendar, Outlook, atau Apple Calendar.');
  };

  return (
    <IntegrationsView
      providers={providers}
      selectedProvider={selectedProvider}
      config={config}
      preview={preview}
      saved={saved}
      loadingProviders={loadingProviders}
      loadingSaved={loadingSaved}
      busy={busy}
      error={error}
      success={success}
      isLoggedIn={Boolean(cloud.user)}
      onSelectProvider={selectProvider}
      onConfigChange={updateConfig}
      onPreview={handlePreview}
      onImportLocal={handleImportLocal}
      onSaveCloud={handleSaveCloud}
      onSyncSaved={handleSyncSaved}
      onDeleteSaved={handleDeleteSaved}
      onExport={handleExport}
      onClearFeedback={() => {
        setError(null);
        setSuccess(null);
      }}
    />
  );
}
