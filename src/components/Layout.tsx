import { NavLink, Outlet } from 'react-router-dom';
import {
  IconCalendar,
  IconClock,
  IconDashboard,
  IconGraduationCap,
  IconMoon,
  IconStats,
  IconSun,
  IconTasks,
  IconTimer,
} from './icons';
import { useTheme } from '../hooks/useTheme';
import { formatLongDate } from '../utils/date';

const links = [
  { to: '/', label: 'Beranda', icon: IconDashboard, end: true },
  { to: '/jadwal', label: 'Jadwal Kuliah', icon: IconCalendar, end: false },
  { to: '/tugas', label: 'Tugas', icon: IconTasks, end: false },
  { to: '/pomodoro', label: 'Pomodoro', icon: IconTimer, end: false },
  { to: '/progres', label: 'Progres', icon: IconStats, end: false },
];

export default function Layout() {
  const { theme, toggleTheme } = useTheme();
  const todayStr = formatLongDate(new Date());

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <IconGraduationCap size={22} />
          </div>
          <div className="brand-info">
            <span className="brand-name">StudyTrack</span>
            <span className="brand-badge">POPL Edition</span>
          </div>
        </div>

        <nav className="nav" aria-label="Menu navigasi utama">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <Icon size={19} />
                <span>{link.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="theme-switch-btn"
            onClick={toggleTheme}
            aria-label="Ganti mode tampilan"
          >
            <span>Tema</span>
            <span className="theme-pill">
              {theme === 'dark' ? (
                <>
                  <IconMoon size={14} /> Gelap
                </>
              ) : (
                <>
                  <IconSun size={14} /> Terang
                </>
              )}
            </span>
          </button>
          <div className="sidebar-note">
            <span className="storage-dot" />
            <span>Tersimpan di browser</span>
          </div>
        </div>
      </aside>

      <div className="main-wrapper">
        <header className="top-bar">
          <div className="top-bar-left">
            <span className="top-bar-greeting">🎓 Dashboard Produktivitas Akademik</span>
          </div>
          <div className="top-bar-right">
            <div className="date-pill">
              <IconClock size={15} />
              <span>{todayStr}</span>
            </div>
            <button
              type="button"
              className="btn secondary sm icon-only"
              onClick={toggleTheme}
              title={`Ganti ke mode ${theme === 'dark' ? 'terang' : 'gelap'}`}
              aria-label="Toggle tema gelap dan terang"
            >
              {theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
