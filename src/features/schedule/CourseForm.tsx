import { useState, type FormEvent } from 'react';
import { IconCheck } from '../../components/icons';
import type { Course, CourseInput, Weekday } from '../../types';
import { DAY_NAMES, timeToMinutes } from '../../utils/date';

interface CourseFormProps {
  initial?: Course;
  onSubmit: (input: CourseInput) => void;
  onCancel: () => void;
}

const COLORS = [
  '#6366f1', // Indigo
  '#10b981', // Emerald
  '#f43f5e', // Rose
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#06b6d4', // Cyan
  '#ec4899', // Pink
];

const DAY_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export default function CourseForm({ initial, onSubmit, onCancel }: CourseFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [day, setDay] = useState<Weekday>(initial?.day ?? 1);
  const [start, setStart] = useState(initial?.start ?? '08:00');
  const [end, setEnd] = useState(initial?.end ?? '09:40');
  const [room, setRoom] = useState(initial?.room ?? '');
  const [color, setColor] = useState(initial?.color ?? COLORS[0]);
  const [error, setError] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Isi nama mata kuliah.');
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      return setError('Jam selesai harus setelah jam mulai.');
    }
    onSubmit({ name: name.trim(), day, start, end, room: room.trim(), color });
    return undefined;
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Nama Mata Kuliah</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="contoh: Pemrograman Web Lanjut"
          autoFocus
        />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Hari Kuliah</span>
          <select value={day} onChange={(e) => setDay(Number(e.target.value) as Weekday)}>
            {DAY_ORDER.map((d) => (
              <option key={d} value={d}>
                {DAY_NAMES[d]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Jam Mulai</span>
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          <span>Jam Selesai</span>
          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>

      <label className="field">
        <span>Ruangan / Lokasi</span>
        <input
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          placeholder="contoh: Lab RPL 2 / Gedung B R.304"
        />
      </label>

      <div className="field">
        <span>Warna Penanda Label</span>
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`swatch${c === color ? ' selected' : ''}`}
              style={{ background: c }}
              aria-label={`Pilih warna ${c}`}
              aria-pressed={c === color}
              onClick={() => setColor(c)}
            >
              {c === color && (
                <IconCheck
                  size={16}
                  style={{
                    color: '#ffffff',
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              )}
            </button>
          ))}
        </div>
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
          {initial ? 'Simpan Perubahan' : 'Tambah Mata Kuliah'}
        </button>
      </div>
    </form>
  );
}
