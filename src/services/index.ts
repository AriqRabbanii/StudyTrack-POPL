import { PomodoroService } from './PomodoroService';
import { ScheduleService } from './ScheduleService';
import { TaskService } from './TaskService';

export const scheduleService = new ScheduleService();
export const taskService = new TaskService();
export const pomodoroService = new PomodoroService();
