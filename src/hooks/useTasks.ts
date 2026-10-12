import { useCallback, useState } from 'react';
import { taskService } from '../services';
import type { Task, TaskInput, TaskStatus } from '../types';

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>(() => taskService.getAll());

  const refresh = useCallback(() => setTasks(taskService.getAll()), []);

  const addTask = useCallback(
    (input: TaskInput) => {
      taskService.add({ ...input, completedAt: null });
      refresh();
    },
    [refresh],
  );

  const updateTask = useCallback(
    (id: string, input: TaskInput) => {
      taskService.update(id, input);
      taskService.setStatus(id, input.status);
      refresh();
    },
    [refresh],
  );

  const setStatus = useCallback(
    (id: string, status: TaskStatus) => {
      taskService.setStatus(id, status);
      refresh();
    },
    [refresh],
  );

  const removeTask = useCallback(
    (id: string) => {
      taskService.remove(id);
      refresh();
    },
    [refresh],
  );

  return { tasks, addTask, updateTask, setStatus, removeTask };
}
