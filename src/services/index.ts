import { AIChatService } from './AIChatService';
import { AIContextService } from './AIContextService';
import { PomodoroService } from './PomodoroService';
import { ScheduleService } from './ScheduleService';
import { TaskService } from './TaskService';

export const scheduleService = new ScheduleService();
export const taskService = new TaskService();
export const pomodoroService = new PomodoroService();
export const aiContextService = new AIContextService(
  scheduleService,
  taskService,
  pomodoroService,
);
export const aiChatService = new AIChatService();
