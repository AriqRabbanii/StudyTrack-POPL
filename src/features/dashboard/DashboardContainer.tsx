import { useMemo } from 'react';
import { useSchedule } from '../../hooks/useSchedule';
import { useStats } from '../../hooks/useStats';
import { useTasks } from '../../hooks/useTasks';
import { pomodoroService } from '../../services';
import type { Task, TaskStatus, Weekday } from '../../types';
import { formatLongDate, minutesNow, timeToMinutes, toISODate } from '../../utils/date';
import DashboardView from './DashboardView';

export default function DashboardContainer() {
  const { courses } = useSchedule();
  const { tasks, setStatus } = useTasks();
  const stats = useStats();

  const today = new Date();
  const todayDay = today.getDay() as Weekday;
  const now = minutesNow();

  const todayCourses = useMemo(
    () =>
      courses
        .filter((c) => c.day === todayDay)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
    [courses, todayDay],
  );

  const ongoing = todayCourses.find(
    (c) => timeToMinutes(c.start) <= now && now < timeToMinutes(c.end),
  );

  const upcomingTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'selesai')
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 4),
    [tasks],
  );

  const handleStatusChange = (task: Task, status: TaskStatus) => {
    setStatus(task.id, status);
  };

  return (
    <DashboardView
      dateLabel={formatLongDate(today)}
      todayCourses={todayCourses}
      ongoingId={ongoing?.id ?? null}
      upcomingTasks={upcomingTasks}
      courses={courses}
      todayMinutes={pomodoroService.getMinutesByDate(toISODate(today))}
      totalJam={stats.totalJam}
      weekly={stats.weekly}
      onStatusChange={handleStatusChange}
    />
  );
}
