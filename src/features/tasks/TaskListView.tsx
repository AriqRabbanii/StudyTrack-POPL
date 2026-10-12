import { useMemo, useState } from 'react';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import {
  IconCalendar,
  IconClock,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTasks,
  IconTrash,
} from '../../components/icons';
import type { Course, Task, TaskStatus } from '../../types';
import { daysUntil, formatDate } from '../../utils/date';
import { courseNameOf, getDeadlineInfo } from '../../utils/deadline';

export type StatusFilter = 'semua' | TaskStatus;
export type SortBy = 'deadline' | 'prioritas';

interface TaskListViewProps {
  tasks: Task[];
  courses: Course[];
  totalCount: number;
  statusFilter: StatusFilter;
  courseFilter: string;
  sortBy: SortBy;
  onStatusFilter: (value: StatusFilter) => void;
  onCourseFilter: (value: string) => void;
  onSortBy: (value: SortBy) => void;
  onAdd: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  belum: 'Belum Dikerjakan',
  dikerjakan: 'Sedang Dikerjakan',
  selesai: 'Selesai',
};

export default function TaskListView(props: TaskListViewProps) {
  const {
    tasks,
    courses,
    totalCount,
    statusFilter,
    courseFilter,
    sortBy,
    onStatusFilter,
    onCourseFilter,
    onSortBy,
    onAdd,
    onEdit,
    onDelete,
    onStatusChange,
  } = props;

  const [search, setSearch] = useState('');

  // Search filter
  const displayedTasks = useMemo(() => {
    if (!search.trim()) return tasks;
    const q = search.toLowerCase();
    return tasks.filter((t) => {
      const courseName = courseNameOf(courses, t.courseId).toLowerCase();
      return t.title.toLowerCase().includes(q) || courseName.includes(q);
    });
  }, [tasks, search, courses]);

  // Statistics
  const completedCount = tasks.filter((t) => t.status === 'selesai').length;
  const overdueCount = tasks.filter(
    (t) => t.status !== 'selesai' && daysUntil(t.deadline) < 0,
  ).length;

  return (
    <>
      <PageHeader
        title="Daftar Tugas"
        subtitle="Pantau deadline akademik, atur skala prioritas, dan tandai tugas yang sudah terselesaikan."
        action={
          <button type="button" className="btn primary" onClick={onAdd}>
            <IconPlus size={18} /> Tambah Tugas
          </button>
        }
      />

      {/* Top summary stats */}
      <div className="bento-grid" style={{ marginBottom: '20px' }}>
        <div className="metric-card" style={{ padding: '16px' }}>
          <div className="metric-top">
            <span className="metric-label">Total Tugas</span>
            <div className="metric-icon-box">
              <IconTasks size={18} />
            </div>
          </div>
          <div className="metric-value" style={{ fontSize: '1.8rem' }}>{totalCount}</div>
        </div>

        <div className="metric-card" style={{ padding: '16px' }}>
          <div className="metric-top">
            <span className="metric-label">Tugas Selesai</span>
            <div className="metric-icon-box emerald">
              <IconTasks size={18} />
            </div>
          </div>
          <div className="metric-value" style={{ fontSize: '1.8rem' }}>{completedCount}</div>
        </div>

        <div className="metric-card" style={{ padding: '16px' }}>
          <div className="metric-top">
            <span className="metric-label">Menunggu Dikerjakan</span>
            <div className="metric-icon-box amber">
              <IconClock size={18} />
            </div>
          </div>
          <div className="metric-value" style={{ fontSize: '1.8rem' }}>
            {totalCount - completedCount}
          </div>
        </div>

        <div className="metric-card" style={{ padding: '16px' }}>
          <div className="metric-top">
            <span className="metric-label">Terlambat</span>
            <div className="metric-icon-box rose">
              <IconClock size={18} />
            </div>
          </div>
          <div className="metric-value" style={{ fontSize: '1.8rem' }}>{overdueCount}</div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="toolbar">
        <div className="toolbar-filters">
          <div className="search-box">
            <IconSearch size={16} />
            <input
              type="text"
              placeholder="Cari judul tugas / mata kuliah..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-tabs">
            {(['semua', 'belum', 'dikerjakan', 'selesai'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-tab${statusFilter === st ? ' active' : ''}`}
                onClick={() => onStatusFilter(st)}
              >
                {st === 'semua'
                  ? 'Semua'
                  : st === 'belum'
                  ? 'Belum'
                  : st === 'dikerjakan'
                  ? 'Sedang Dikerjakan'
                  : 'Selesai'}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="field inline">
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Mata Kuliah:</span>
            <select
              value={courseFilter}
              onChange={(e) => onCourseFilter(e.target.value)}
              style={{ padding: '6px 12px', fontSize: '0.85rem' }}
            >
              <option value="semua">Semua Mata Kuliah</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field inline">
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Urutan:</span>
            <select
              value={sortBy}
              onChange={(e) => onSortBy(e.target.value as SortBy)}
              style={{ padding: '6px 12px', fontSize: '0.85rem' }}
            >
              <option value="deadline">Deadline Terdekat</option>
              <option value="prioritas">Prioritas Tertinggi</option>
            </select>
          </label>
        </div>
      </div>

      {totalCount === 0 ? (
        <EmptyState
          title="Belum Ada Tugas Tercatat"
          hint="Mulai mencatat tugas kuliah, laporan praktikum, atau proyek agar tidak terlambat."
          icon={<IconTasks size={32} />}
          action={
            <button type="button" className="btn primary" onClick={onAdd}>
              <IconPlus size={18} /> Tambah Tugas
            </button>
          }
        />
      ) : displayedTasks.length === 0 ? (
        <EmptyState
          title="Tidak Ada Tugas Yang Cocok"
          hint="Coba sesuaikan kata kunci pencarian atau ganti filter status di atas."
          icon={<IconSearch size={32} />}
        />
      ) : (
        <ul className="task-list">
          {displayedTasks.map((task) => {
            const info = getDeadlineInfo(task);
            const course = courses.find((c) => c.id === task.courseId);

            return (
              <li key={task.id} className={`task ${task.status === 'selesai' ? 'is-done' : ''}`}>
                <input
                  type="checkbox"
                  className="task-check"
                  checked={task.status === 'selesai'}
                  aria-label={`Tandai "${task.title}" selesai`}
                  onChange={(e) =>
                    onStatusChange(task, e.target.checked ? 'selesai' : 'belum')
                  }
                />

                <div className="task-main">
                  <p className="task-title">{task.title}</p>
                  <div className="task-meta">
                    {course ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          color: 'var(--ink-soft)',
                          fontWeight: 600,
                        }}
                      >
                        <span
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            background: course.color,
                          }}
                        />
                        {course.name}
                      </span>
                    ) : (
                      <span>Tanpa mata kuliah</span>
                    )}
                    <span>·</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <IconCalendar size={13} />
                      {formatDate(task.deadline)}
                    </span>
                    <span>·</span>
                    <span className={`task-priority-tag ${task.priority}`}>
                      Prioritas {task.priority}
                    </span>
                  </div>
                </div>

                <span className={`badge ${info.tone}`}>{info.label}</span>

                <select
                  className="status-select"
                  value={task.status}
                  aria-label={`Status tugas "${task.title}"`}
                  onChange={(e) => onStatusChange(task, e.target.value as TaskStatus)}
                >
                  {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>

                <div className="row-actions">
                  <button
                    type="button"
                    className="link"
                    onClick={() => onEdit(task)}
                    aria-label={`Ubah tugas ${task.title}`}
                  >
                    <IconPencil size={14} /> Ubah
                  </button>
                  <button
                    type="button"
                    className="link danger"
                    onClick={() => onDelete(task)}
                    aria-label={`Hapus tugas ${task.title}`}
                  >
                    <IconTrash size={14} /> Hapus
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
