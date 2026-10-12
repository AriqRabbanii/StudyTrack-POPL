import type { Task } from '../types';
import { daysUntil } from './date';

export type DeadlineTone = 'late' | 'soon' | 'normal' | 'done';

export interface DeadlineInfo {
  label: string;
  tone: DeadlineTone;
}

export function getDeadlineInfo(task: Task): DeadlineInfo {
  if (task.status === 'selesai') return { label: 'Selesai', tone: 'done' };
  const diff = daysUntil(task.deadline);
  if (diff < 0) return { label: `Terlambat ${Math.abs(diff)} hari`, tone: 'late' };
  if (diff === 0) return { label: 'Hari ini', tone: 'soon' };
  if (diff === 1) return { label: 'Besok', tone: 'soon' };
  if (diff <= 3) return { label: `${diff} hari lagi`, tone: 'soon' };
  return { label: `${diff} hari lagi`, tone: 'normal' };
}

export function courseNameOf(
  courses: { id: string; name: string }[],
  courseId: string | null,
): string {
  if (!courseId) return 'Tanpa mata kuliah';
  return courses.find((c) => c.id === courseId)?.name ?? 'Tanpa mata kuliah';
}
