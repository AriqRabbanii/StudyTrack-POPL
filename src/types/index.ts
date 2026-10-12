/** 0 = Minggu, 1 = Senin, ... 6 = Sabtu (sama dengan Date.getDay()) */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Course {
  id: string;
  name: string;
  day: Weekday;
  start: string; // "HH:mm"
  end: string; // "HH:mm"
  room: string;
  color: string;
}
export type CourseInput = Omit<Course, 'id'>;

export type TaskStatus = 'belum' | 'dikerjakan' | 'selesai';
export type TaskPriority = 'rendah' | 'sedang' | 'tinggi';

export interface Task {
  id: string;
  title: string;
  courseId: string | null;
  deadline: string; // "YYYY-MM-DD"
  priority: TaskPriority;
  status: TaskStatus;
  completedAt: string | null; // "YYYY-MM-DD"
}
export type TaskInput = Omit<Task, 'id' | 'completedAt'>;

export interface PomodoroSession {
  id: string;
  date: string; // "YYYY-MM-DD"
  minutes: number;
  taskId: string | null;
}

export type PomodoroMode = 'fokus' | 'istirahat';

export interface PomodoroSettings {
  focusMinutes: number;
  breakMinutes: number;
}

export interface WeeklyPoint {
  label: string;
  menit: number;
  jam: number;
}
