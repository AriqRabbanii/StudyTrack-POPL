import { useMemo } from 'react';
import { pomodoroService, taskService } from '../services';
import type { TaskStatus, WeeklyPoint } from '../types';
import { addDays, DAY_SHORT, toISODate } from '../utils/date';
import { useDataVersion } from './useDataVersion';

export interface StatusPoint {
  name: string;
  status: TaskStatus;
  jumlah: number;
}

export function useStats() {
  const version = useDataVersion();

  return useMemo(() => {
    const sessions = pomodoroService.getAll();
    const tasks = taskService.getAll();
    const today = new Date();

    const weekly: WeeklyPoint[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const day = addDays(today, -i);
      const iso = toISODate(day);
      const menit = sessions.filter((s) => s.date === iso).reduce((sum, s) => sum + s.minutes, 0);
      weekly.push({ label: DAY_SHORT[day.getDay()], menit, jam: Math.round((menit / 60) * 10) / 10 });
    }

    const totalMenit = weekly.reduce((sum, p) => sum + p.menit, 0);
    const count = (status: TaskStatus) => tasks.filter((t) => t.status === status).length;
    const statusData: StatusPoint[] = [
      { name: 'Belum', status: 'belum', jumlah: count('belum') },
      { name: 'Dikerjakan', status: 'dikerjakan', jumlah: count('dikerjakan') },
      { name: 'Selesai', status: 'selesai', jumlah: count('selesai') },
    ];

    return {
      weekly,
      totalJam: Math.round((totalMenit / 60) * 10) / 10,
      hasStudyData: totalMenit > 0,
      statusData,
      tasksDone: count('selesai'),
      tasksTotal: tasks.length,
    };
  }, [version]);
}
