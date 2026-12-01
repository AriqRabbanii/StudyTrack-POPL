import type { StudyContextPayload, Weekday } from '../types';
import {
  DAY_NAMES,
  DAY_SHORT,
  addDays,
  formatLongDate,
  minutesNow,
  timeToMinutes,
  toISODate,
} from '../utils/date';
import { courseNameOf, getDeadlineInfo } from '../utils/deadline';
import { PomodoroService } from './PomodoroService';
import { ScheduleService } from './ScheduleService';
import { TaskService } from './TaskService';

/**
 * Mengumpulkan ringkasan konteks akademik aktual dari service StudyTrack
 * (tugas, jadwal kuliah, dan sesi Pomodoro) untuk dikirim ke backend AI
 * secara terstruktur dan minimal.
 */
export class AIContextService {
  constructor(
    private readonly scheduleService: ScheduleService,
    private readonly taskService: TaskService,
    private readonly pomodoroService: PomodoroService,
  ) {}

  buildContext(): StudyContextPayload {
    const now = new Date();
    const todayIso = toISODate(now);
    const todayDay = now.getDay() as Weekday;
    const nowMinutes = minutesNow();
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const allCourses = this.scheduleService.getAll();
    const allTasks = this.taskService.getAll();
    const allSessions = this.pomodoroService.getAll();

    const courses = allCourses.map((c) => {
      const isToday = c.day === todayDay;
      const isOngoing =
        isToday && timeToMinutes(c.start) <= nowMinutes && nowMinutes < timeToMinutes(c.end);
      return {
        id: c.id,
        name: c.name,
        dayName: DAY_NAMES[c.day],
        start: c.start,
        end: c.end,
        room: c.room,
        isToday,
        isOngoing,
      };
    });

    const tasks = [...allTasks]
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 60)
      .map((t) => ({
        id: t.id,
        title: t.title,
        courseName: courseNameOf(allCourses, t.courseId),
        deadline: t.deadline,
        deadlineLabel: getDeadlineInfo(t).label,
        priority: t.priority,
        status: t.status,
      }));

    const dailyBreakdown: { label: string; minutes: number }[] = [];
    let weeklyMinutes = 0;
    for (let i = 6; i >= 0; i -= 1) {
      const day = addDays(now, -i);
      const iso = toISODate(day);
      const minutes = allSessions
        .filter((s) => s.date === iso)
        .reduce((sum, s) => sum + s.minutes, 0);
      weeklyMinutes += minutes;
      dailyBreakdown.push({
        label: DAY_SHORT[day.getDay()],
        minutes,
      });
    }

    const todaySessions = this.pomodoroService.getSessionsByDate(todayIso);
    const todayMinutes = todaySessions.reduce((sum, s) => sum + s.minutes, 0);

    return {
      currentDateLabel: formatLongDate(now),
      currentTime,
      todayDayName: DAY_NAMES[todayDay],
      tasks,
      courses,
      pomodoro: {
        todayMinutes,
        todaySessions: todaySessions.length,
        weeklyMinutes,
        weeklyHours: Math.round((weeklyMinutes / 60) * 10) / 10,
        totalSessions: allSessions.length,
        dailyBreakdown,
      },
      taskStats: {
        total: allTasks.length,
        pending: allTasks.filter((t) => t.status === 'belum').length,
        inProgress: allTasks.filter((t) => t.status === 'dikerjakan').length,
        done: allTasks.filter((t) => t.status === 'selesai').length,
      },
    };
  }
}
