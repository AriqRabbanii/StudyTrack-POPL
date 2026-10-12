import { useState, type FormEvent } from 'react';
import type { Course, Task, TaskInput, TaskPriority, TaskStatus } from '../../types';
import { addDays, toISODate } from '../../utils/date';

interface TaskFormProps {
  initial?: Task;
  courses: Course[];
  onSubmit: (input: TaskInput) => void;
  onCancel: () => void;
}

export default function TaskForm({ initial, courses, onSubmit, onCancel }: TaskFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [courseId, setCourseId] = useState(initial?.courseId ?? '');
  const [deadline, setDeadline] = useState(initial?.deadline ?? toISODate(addDays(new Date(), 3)));
  const [priority, setPriority] = useState<TaskPriority>(initial?.priority ?? 'sedang');
  const [status, setStatus] = useState<TaskStatus>(initial?.status ?? 'belum');
  const [error, setError] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setError('Isi judul tugas kuliah.');
    if (!deadline) return setError('Pilih tanggal deadline pengumpulan.');
    onSubmit({ title: title.trim(), courseId: courseId || null, deadline, priority, status });
    return undefined;
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Judul Tugas</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="contoh: Membuat ERD & Normalisasi Basis Data"
          autoFocus
        />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Mata Kuliah Terkait</span>
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Tanpa Mata Kuliah</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Batas Waktu (Deadline)</span>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Skala Prioritas</span>
          <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
            <option value="tinggi">🔴 Tinggi (Mendesak / Bobot Besar)</option>
            <option value="sedang">🟡 Sedang (Standar)</option>
            <option value="rendah">🔵 Rendah (Santai)</option>
          </select>
        </label>

        <label className="field">
          <span>Status Awal</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
            <option value="belum">Belum Dikerjakan</option>
            <option value="dikerjakan">Sedang Dikerjakan</option>
            <option value="selesai">Selesai</option>
          </select>
        </label>
      </div>

      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onCancel}>
          Batal
        </button>
        <button type="submit" className="btn primary">
          {initial ? 'Simpan Perubahan' : 'Tambah Tugas'}
        </button>
      </div>
    </form>
  );
}
