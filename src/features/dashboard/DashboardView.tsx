import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import {
  IconArrowRight,
  IconCalendar,
  IconClock,
  IconFlame,
  IconMapPin,
  IconPlay,
  IconSparkles,
  IconTasks,
  IconTimer,
} from '../../components/icons';
import type { Course, Task, TaskStatus, WeeklyPoint } from '../../types';
import { formatDate } from '../../utils/date';
import { courseNameOf, getDeadlineInfo } from '../../utils/deadline';

interface DashboardViewProps {
  dateLabel: string;
  todayCourses: Course[];
  ongoingId: string | null;
  upcomingTasks: Task[];
  courses: Course[];
  todayMinutes: number;
  totalJam: number;
  weekly: WeeklyPoint[];
  onStatusChange: (task: Task, status: TaskStatus) => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat Pagi';
  if (hour < 15) return 'Selamat Siang';
  if (hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

export default function DashboardView({
  dateLabel,
  todayCourses,
  ongoingId,
  upcomingTasks,
  courses,
  todayMinutes,
  totalJam,
  weekly,
  onStatusChange,
}: DashboardViewProps) {
  const ongoingCourse = todayCourses.find((c) => c.id === ongoingId);

  return (
    <>
      <PageHeader
        title="Beranda"
        subtitle={dateLabel}
        badge={
          <span className="chip">
            <IconSparkles size={13} style={{ display: 'inline', marginRight: '4px' }} />
            Aktif
          </span>
        }
        action={
          <Link to="/pomodoro" className="btn primary">
            <IconPlay size={16} /> Mulai Pomodoro
          </Link>
        }
      />

      {/* Hero Welcome Banner */}
      <section className="hero-banner">
        <div>
          <h2 className="hero-title">{getGreeting()}, Rekan Mahasiswa! 👋</h2>
          <p className="hero-desc">
            {ongoingCourse ? (
              <>
                Kuliah <strong>{ongoingCourse.name}</strong> sedang berlangsung di {ongoingCourse.room || 'ruang kuliah'}.
              </>
            ) : upcomingTasks.length > 0 ? (
              <>
                Kamu memiliki <strong>{upcomingTasks.length} tugas terdekat</strong> yang perlu diselesaikan.
              </>
            ) : (
              'Semua tugas telah diselesaikan. Waktu yang tepat untuk mengulang materi kuliah.'
            )}
          </p>
        </div>
        <div className="hero-actions">
          <Link to="/tugas" className="btn secondary sm">
            <IconTasks size={15} /> Lihat Tugas
          </Link>
          <Link to="/jadwal" className="btn secondary sm">
            <IconCalendar size={15} /> Jadwal Hari Ini
          </Link>
        </div>
      </section>

      {/* Bento Metric Cards */}
      <div className="bento-grid">
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Fokus Hari Ini</span>
            <div className="metric-icon-box amber">
              <IconFlame size={19} />
            </div>
          </div>
          <div className="metric-value">{todayMinutes} <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--muted)' }}>mnt</span></div>
          <div className="metric-footer">
            <span>Sesi pomodoro tercatat hari ini</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Belajar 7 Hari</span>
            <div className="metric-icon-box">
              <IconTimer size={19} />
            </div>
          </div>
          <div className="metric-value">{totalJam} <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--muted)' }}>jam</span></div>
          <div className="metric-footer">
            <span>Akumulasi jam belajar minggu ini</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Kuliah Hari Ini</span>
            <div className="metric-icon-box emerald">
              <IconCalendar size={19} />
            </div>
          </div>
          <div className="metric-value">{todayCourses.length} <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--muted)' }}>kelas</span></div>
          <div className="metric-footer">
            {ongoingId ? (
              <span className="ongoing-live-badge">
                <span className="live-dot" /> Ada kelas aktif
              </span>
            ) : (
              <span>Jadwal kuliah hari ini</span>
            )}
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Tugas Pending</span>
            <div className="metric-icon-box rose">
              <IconTasks size={19} />
            </div>
          </div>
          <div className="metric-value">{upcomingTasks.length} <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--muted)' }}>tugas</span></div>
          <div className="metric-footer">
            <span>Menunggu penyelesaian</span>
          </div>
        </div>
      </div>

      {/* Main 2-column: Today's Courses & Upcoming Tasks */}
      <div className="two-col">
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconCalendar size={18} />
              </div>
              <h2>Kuliah Hari Ini</h2>
            </div>
            <Link to="/jadwal" className="link">
              Semua jadwal <IconArrowRight size={14} />
            </Link>
          </div>

          {todayCourses.length === 0 ? (
            <div className="day-empty" style={{ margin: '8px 0' }}>
              Tidak ada jadwal perkuliahan hari ini. Manfaatkan waktu luang untuk belajar mandiri!
            </div>
          ) : (
            <ul className="plain-list">
              {todayCourses.map((c) => {
                const isOngoing = c.id === ongoingId;
                return (
                  <li
                    key={c.id}
                    className={`mini-course${isOngoing ? ' ongoing' : ''}`}
                    style={{ borderLeftColor: c.color }}
                  >
                    <div className="course-time">
                      <IconClock size={14} />
                      <span>{c.start} – {c.end}</span>
                    </div>
                    <div>
                      <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{c.name}</span>
                      {isOngoing && (
                        <div style={{ marginTop: '4px' }}>
                          <span className="ongoing-live-badge">
                            <span className="live-dot" /> Sedang Berlangsung
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="course-room">
                      <IconMapPin size={14} />
                      <span>{c.room || 'Ruang belum diisi'}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconTasks size={18} />
              </div>
              <h2>Tugas Terdekat</h2>
            </div>
            <Link to="/tugas" className="link">
              Semua tugas <IconArrowRight size={14} />
            </Link>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="day-empty" style={{ margin: '8px 0' }}>
              🎉 Hebat! Semua tugas sudah selesai dikerjakan.
            </div>
          ) : (
            <ul className="plain-list">
              {upcomingTasks.map((t) => {
                const info = getDeadlineInfo(t);
                return (
                  <li key={t.id} className="mini-task">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <input
                        type="checkbox"
                        className="task-check"
                        checked={t.status === 'selesai'}
                        aria-label={`Selesaikan tugas "${t.title}"`}
                        onChange={(e) => onStatusChange(t, e.target.checked ? 'selesai' : 'belum')}
                      />
                      <div>
                        <p className="task-title" style={{ fontSize: '0.96rem' }}>{t.title}</p>
                        <p className="task-meta">
                          <span>{courseNameOf(courses, t.courseId)}</span>
                          <span>·</span>
                          <span>{formatDate(t.deadline)}</span>
                        </p>
                      </div>
                    </div>
                    <span className={`badge ${info.tone}`}>{info.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* 7-Day Study Time Chart */}
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-group">
            <div className="panel-icon">
              <IconTimer size={18} />
            </div>
            <div>
              <h2>Menit Belajar 7 Hari Terakhir</h2>
              <p className="muted" style={{ fontSize: '0.86rem', marginTop: '2px' }}>
                Pelacakan sesi fokus pomodoro per hari
              </p>
            </div>
          </div>
        </div>

        <div className="chart mini">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} stroke="var(--muted)" fontSize={12} />
              <YAxis tickLine={false} axisLine={false} stroke="var(--muted)" fontSize={12} unit=" m" />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload as WeeklyPoint;
                    return (
                      <div className="chart-tooltip">
                        <div style={{ color: 'var(--muted)', marginBottom: '2px' }}>{data.label}</div>
                        <div style={{ color: '#818cf8', fontWeight: 700 }}>
                          {data.menit} menit ({data.jam} jam)
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
                cursor={{ fill: 'var(--bg-subtle)' }}
              />
              <Bar dataKey="menit" fill="url(#barGradient)" radius={[6, 6, 0, 0]} />
              <defs>
                <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={1} />
                  <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.8} />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  );
}
