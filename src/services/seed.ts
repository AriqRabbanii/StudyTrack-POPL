import type { Course, PomodoroSession, Task } from '../types';
import { addDays, toISODate } from '../utils/date';

/** Data contoh agar dashboard tidak kosong saat pertama kali dibuka. */
export function seedCourses(): Course[] {
  return [
    { id: 'c1', name: 'Pemrograman Web', day: 1, start: '08:00', end: '10:30', room: 'Lab 2', color: '#2F5BEA' },
    { id: 'c2', name: 'Basis Data', day: 2, start: '10:00', end: '12:30', room: 'R. 301', color: '#0E7C66' },
    { id: 'c3', name: 'Struktur Data', day: 3, start: '13:00', end: '15:30', room: 'R. 204', color: '#D64933' },
    { id: 'c4', name: 'Rekayasa Perangkat Lunak', day: 4, start: '08:00', end: '10:30', room: 'R. 105', color: '#8A4FFF' },
    { id: 'c5', name: 'Praktikum POPL', day: 5, start: '09:00', end: '11:30', room: 'Lab 1', color: '#C77700' },
    { id: 'c6', name: 'Bahasa Inggris', day: 6, start: '09:00', end: '10:30', room: 'R. 110', color: '#0B7285' },
  ];
}

export function seedTasks(): Task[] {
  const today = new Date();
  const d = (n: number) => toISODate(addDays(today, n));
  return [
    { id: 't1', title: 'Laporan praktikum Docker', courseId: 'c5', deadline: d(1), priority: 'tinggi', status: 'dikerjakan', completedAt: null },
    { id: 't2', title: 'Latihan soal join SQL', courseId: 'c2', deadline: d(3), priority: 'sedang', status: 'belum', completedAt: null },
    { id: 't3', title: 'Implementasi linked list', courseId: 'c3', deadline: d(5), priority: 'sedang', status: 'belum', completedAt: null },
    { id: 't4', title: 'Ringkasan bab UML', courseId: 'c4', deadline: d(-1), priority: 'rendah', status: 'belum', completedAt: null },
    { id: 't5', title: 'Wireframe halaman utama', courseId: 'c1', deadline: d(-2), priority: 'tinggi', status: 'selesai', completedAt: d(-3) },
    { id: 't6', title: 'Kuis kosakata', courseId: 'c6', deadline: d(-4), priority: 'rendah', status: 'selesai', completedAt: d(-4) },
  ];
}

export function seedSessions(): PomodoroSession[] {
  const today = new Date();
  const perDay = [2, 3, 1, 4, 0, 3, 2];
  const sessions: PomodoroSession[] = [];
  perDay.forEach((count, offset) => {
    for (let i = 0; i < count; i += 1) {
      sessions.push({
        id: `s${offset}-${i}`,
        date: toISODate(addDays(today, -offset)),
        minutes: 25,
        taskId: null,
      });
    }
  });
  return sessions;
}
