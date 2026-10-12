import { useState } from 'react';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import {
  IconCalendar,
  IconClock,
  IconMapPin,
  IconPencil,
  IconPlus,
  IconTrash,
} from '../../components/icons';
import type { Course, Weekday } from '../../types';
import { DAY_NAMES } from '../../utils/date';

interface ScheduleViewProps {
  days: { day: Weekday; courses: Course[] }[];
  todayDay: Weekday;
  ongoingId: string | null;
  isEmpty: boolean;
  onAdd: () => void;
  onEdit: (course: Course) => void;
  onDelete: (course: Course) => void;
}

export default function ScheduleView({
  days,
  todayDay,
  ongoingId,
  isEmpty,
  onAdd,
  onEdit,
  onDelete,
}: ScheduleViewProps) {
  const [filterDay, setFilterDay] = useState<number | 'all'>('all');

  const filteredDays = filterDay === 'all' ? days : days.filter((d) => d.day === filterDay);

  return (
    <>
      <PageHeader
        title="Jadwal Kuliah"
        subtitle="Kelola jadwal mingguan, ruang perkuliahan, dan pantau kelas yang sedang berlangsung."
        action={
          <button type="button" className="btn primary" onClick={onAdd}>
            <IconPlus size={18} /> Tambah Mata Kuliah
          </button>
        }
      />

      {/* Day Filter Tabs */}
      {!isEmpty && (
        <div className="toolbar" style={{ marginBottom: '24px' }}>
          <div className="filter-tabs">
            <button
              type="button"
              className={`filter-tab${filterDay === 'all' ? ' active' : ''}`}
              onClick={() => setFilterDay('all')}
            >
              Semua Hari
            </button>
            <button
              type="button"
              className={`filter-tab${filterDay === todayDay ? ' active' : ''}`}
              onClick={() => setFilterDay(todayDay)}
            >
              Hari Ini ({DAY_NAMES[todayDay]})
            </button>
          </div>
          <span className="muted" style={{ fontSize: '0.85rem' }}>
            {days.reduce((acc, d) => acc + d.courses.length, 0)} Total Mata Kuliah
          </span>
        </div>
      )}

      {isEmpty ? (
        <EmptyState
          title="Jadwal Kuliah Masih Kosong"
          hint="Tambahkan mata kuliah pertamamu supaya jadwal mingguan terlihat rapi dan terorganisir."
          icon={<IconCalendar size={32} />}
          action={
            <button type="button" className="btn primary" onClick={onAdd}>
              <IconPlus size={18} /> Tambah Mata Kuliah
            </button>
          }
        />
      ) : (
        <div className="week">
          {filteredDays.map(({ day, courses }) => {
            const isToday = day === todayDay;
            return (
              <section key={day} className={`day${isToday ? ' today' : ''}`}>
                <div className="day-header">
                  <h2 className="day-name">
                    <span>{DAY_NAMES[day]}</span>
                    {courses.length > 0 && (
                      <span className="badge" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                        {courses.length}
                      </span>
                    )}
                  </h2>
                  {isToday && <span className="chip">Hari Ini</span>}
                </div>

                {courses.length === 0 ? (
                  <p className="day-empty">Tidak ada kelas kuliah</p>
                ) : (
                  courses.map((course) => {
                    const isOngoing = course.id === ongoingId;
                    return (
                      <article
                        key={course.id}
                        className={`course${isOngoing ? ' ongoing' : ''}`}
                        style={{ borderLeftColor: course.color }}
                      >
                        <div className="course-time">
                          <IconClock size={13} />
                          <span>
                            {course.start} – {course.end}
                          </span>
                          {isOngoing && (
                            <span className="ongoing-live-badge" style={{ marginLeft: 'auto' }}>
                              <span className="live-dot" /> Berlangsung
                            </span>
                          )}
                        </div>
                        <h3 className="course-name">{course.name}</h3>
                        <p className="course-room">
                          <IconMapPin size={13} />
                          <span>{course.room || 'Ruangan belum diisi'}</span>
                        </p>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="link"
                            onClick={() => onEdit(course)}
                            aria-label={`Ubah jadwal ${course.name}`}
                          >
                            <IconPencil size={13} /> Ubah
                          </button>
                          <button
                            type="button"
                            className="link danger"
                            onClick={() => onDelete(course)}
                            aria-label={`Hapus jadwal ${course.name}`}
                          >
                            <IconTrash size={13} /> Hapus
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
