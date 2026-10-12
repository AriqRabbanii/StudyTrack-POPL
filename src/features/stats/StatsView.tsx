import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import {
  IconCheck,
  IconFlame,
  IconSparkles,
  IconStats,
  IconTasks,
  IconTimer,
} from '../../components/icons';
import type { StatusPoint } from '../../hooks/useStats';
import type { WeeklyPoint } from '../../types';

interface StatsViewProps {
  weekly: WeeklyPoint[];
  totalJam: number;
  hasStudyData: boolean;
  statusData: StatusPoint[];
  tasksDone: number;
  tasksTotal: number;
}

const STATUS_COLOR: Record<string, string> = {
  belum: '#94a3b8',
  dikerjakan: '#6366f1',
  selesai: '#10b981',
};

export default function StatsView({
  weekly,
  totalJam,
  hasStudyData,
  statusData,
  tasksDone,
  tasksTotal,
}: StatsViewProps) {
  const percent = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
  const avgJamPerDay = Math.round((totalJam / 7) * 10) / 10;

  // Find most productive day
  const bestDay = [...weekly].sort((a, b) => b.menit - a.menit)[0];

  return (
    <>
      <PageHeader
        title="Progres & Analitik"
        subtitle="Analisis kebiasaan belajar 7 hari terakhir dan distribusi penyelesaian tugas akademik."
        badge={
          <span className="chip">
            <IconSparkles size={13} style={{ display: 'inline', marginRight: '4px' }} />
            Insight
          </span>
        }
      />

      {/* KPI Bento Grid */}
      <div className="bento-grid">
        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Total Belajar</span>
            <div className="metric-icon-box">
              <IconTimer size={19} />
            </div>
          </div>
          <div className="metric-value">
            {totalJam} <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--muted)' }}>jam</span>
          </div>
          <div className="metric-footer">
            <span>7 hari terakhir</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Rata-rata Harian</span>
            <div className="metric-icon-box amber">
              <IconFlame size={19} />
            </div>
          </div>
          <div className="metric-value">
            {avgJamPerDay} <span style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--muted)' }}>jam/hari</span>
          </div>
          <div className="metric-footer">
            <span>Target optimal: ~1.5 jam</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Tingkat Selesai</span>
            <div className="metric-icon-box emerald">
              <IconCheck size={19} />
            </div>
          </div>
          <div className="metric-value">{percent}%</div>
          <div className="metric-footer">
            <span>{tasksDone} dari {tasksTotal} tugas selesai</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-top">
            <span className="metric-label">Hari Terproduktif</span>
            <div className="metric-icon-box">
              <IconStats size={19} />
            </div>
          </div>
          <div className="metric-value" style={{ fontSize: '1.7rem' }}>
            {bestDay && bestDay.menit > 0 ? `${bestDay.label} (${bestDay.jam}j)` : '-'}
          </div>
          <div className="metric-footer">
            <span>Sesi belajar terbanyak</span>
          </div>
        </div>
      </div>

      <div className="two-col wide-first">
        {/* Weekly Study Time Bar Chart */}
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconTimer size={18} />
              </div>
              <div>
                <h2>Jam Belajar per Hari</h2>
                <p className="muted" style={{ fontSize: '0.85rem', marginTop: '2px' }}>
                  Total {totalJam} jam akumulasi fokus dalam seminggu
                </p>
              </div>
            </div>
          </div>

          {hasStudyData ? (
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly} margin={{ top: 12, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} stroke="var(--muted)" fontSize={12} />
                  <YAxis tickLine={false} axisLine={false} stroke="var(--muted)" fontSize={12} unit=" j" />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as WeeklyPoint;
                        return (
                          <div className="chart-tooltip">
                            <div style={{ color: 'var(--muted)', marginBottom: '2px' }}>{data.label}</div>
                            <div style={{ color: '#818cf8', fontWeight: 700 }}>
                              {data.jam} jam ({data.menit} menit)
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                    cursor={{ fill: 'var(--bg-subtle)' }}
                  />
                  <Bar dataKey="jam" fill="url(#statsBarGradient)" radius={[6, 6, 0, 0]} />
                  <defs>
                    <linearGradient id="statsBarGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={1} />
                      <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.7} />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Belum Ada Sesi Fokus Terdata"
              hint="Selesaikan setidaknya satu sesi Pomodoro agar grafik tren belajar terisi otomatis."
              icon={<IconTimer size={32} />}
            />
          )}
        </section>

        {/* Task Status Distribution */}
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-group">
              <div className="panel-icon">
                <IconTasks size={18} />
              </div>
              <div>
                <h2>Status Tugas</h2>
                <p className="muted" style={{ fontSize: '0.85rem', marginTop: '2px' }}>
                  {percent}% tugas telah terselesaikan
                </p>
              </div>
            </div>
          </div>

          {tasksTotal > 0 ? (
            <>
              {/* Progress Bar */}
              <div style={{ marginBottom: '16px' }}>
                <div
                  style={{
                    display: 'flex',
                    height: '10px',
                    borderRadius: '999px',
                    overflow: 'hidden',
                    background: 'var(--line)',
                    gap: '2px',
                  }}
                >
                  {statusData.map((s) => {
                    const widthPercent = (s.jumlah / tasksTotal) * 100;
                    if (widthPercent === 0) return null;
                    return (
                      <div
                        key={s.status}
                        style={{
                          width: `${widthPercent}%`,
                          backgroundColor: STATUS_COLOR[s.status],
                          transition: 'width 0.4s ease',
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="chart small">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} stroke="var(--muted)" fontSize={12} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} stroke="var(--muted)" fontSize={12} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload as StatusPoint;
                          return (
                            <div className="chart-tooltip">
                              <div style={{ color: 'var(--muted)', marginBottom: '2px' }}>{data.name}</div>
                              <div style={{ color: STATUS_COLOR[data.status], fontWeight: 700 }}>
                                {data.jumlah} tugas ({Math.round((data.jumlah / tasksTotal) * 100)}%)
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                      cursor={{ fill: 'var(--bg-subtle)' }}
                    />
                    <Bar dataKey="jumlah" radius={[6, 6, 0, 0]}>
                      {statusData.map((point) => (
                        <Cell key={point.status} fill={STATUS_COLOR[point.status]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--line)' }}>
                {statusData.map((item) => (
                  <div key={item.status} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}>
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: STATUS_COLOR[item.status],
                      }}
                    />
                    <span className="muted">{item.name}:</span>
                    <strong>{item.jumlah}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyState
              title="Belum Ada Tugas"
              hint="Tambahkan tugas di halaman Tugas untuk melihat distribusi status."
              icon={<IconTasks size={32} />}
            />
          )}
        </section>
      </div>

      {/* Productivity Insight Card */}
      <section className="panel" style={{ background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.08) 0%, rgba(168, 85, 247, 0.05) 100%)', borderColor: 'rgba(99, 102, 241, 0.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="metric-icon-box">
            <IconSparkles size={20} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', color: 'var(--ink)' }}>Tips Produktivitas Mahasiswa</h3>
            <p className="muted" style={{ fontSize: '0.88rem', marginTop: '2px' }}>
              Berdasarkan prinsip Cognitive Load Theory, menjaga sesi belajar dalam blok 25-50 menit yang diselingi istirahat 5 menit dapat mencegah burnout dan mempertahankan daya serap memori jangka panjang hingga 40% lebih baik dibandingkan sesi maraton semalaman.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
