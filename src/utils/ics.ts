import type { Course, Task } from '../types';
import { DAY_NAMES } from './date';

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function foldLine(line: string): string {
  if (line.length <= 74) return line;
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  parts.push(rest);
  return parts.join('\r\n');
}

function nextDateForDay(day: number, from = new Date()): Date {
  const result = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const diff = (day - result.getDay() + 7) % 7;
  result.setDate(result.getDate() + diff);
  return result;
}

function dateStamp(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function dateTimeStamp(date: Date, time: string): string {
  return `${dateStamp(date)}T${time.replace(':', '')}00`;
}

function addDays(date: Date, amount: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
}

export function buildStudyTrackIcs(courses: Course[], tasks: Task[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyTrack//StudyTrack Calendar//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:StudyTrack',
    'X-WR-TIMEZONE:Asia/Jakarta',
  ];

  const now = new Date();
  const until = addDays(now, 365);

  for (const course of courses.filter((item) => !item.deletedAt)) {
    const startDate = nextDateForDay(course.day, now);
    lines.push(
      'BEGIN:VEVENT',
      `UID:course-${course.id}@studytrack.local`,
      `DTSTAMP:${dateStamp(now)}T000000Z`,
      `DTSTART:${dateTimeStamp(startDate, course.start)}`,
      `DTEND:${dateTimeStamp(startDate, course.end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[course.day]};UNTIL=${dateStamp(until)}T235959Z`,
      `SUMMARY:${escapeText(course.name)}`,
      `LOCATION:${escapeText(course.room)}`,
      `DESCRIPTION:${escapeText(
        `Jadwal kuliah ${course.name} (${DAY_NAMES[course.day]}) dari StudyTrack.`,
      )}`,
      'END:VEVENT',
    );
  }

  for (const task of tasks.filter((item) => !item.deletedAt)) {
    const [year, month, day] = task.deadline.split('-').map(Number);
    if (!year || !month || !day) continue;
    const due = new Date(year, month - 1, day);
    lines.push(
      'BEGIN:VEVENT',
      `UID:task-${task.id}@studytrack.local`,
      `DTSTAMP:${dateStamp(now)}T000000Z`,
      `DTSTART;VALUE=DATE:${dateStamp(due)}`,
      `DTEND;VALUE=DATE:${dateStamp(addDays(due, 1))}`,
      `SUMMARY:${escapeText(`[Tugas] ${task.title}`)}`,
      `DESCRIPTION:${escapeText(
        `Status: ${task.status} | Prioritas: ${task.priority}${
          task.courseLabel ? ` | Mata kuliah: ${task.courseLabel}` : ''
        }`,
      )}`,
      task.status === 'selesai' ? 'STATUS:COMPLETED' : 'STATUS:CONFIRMED',
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n');
}

export function downloadIcs(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
