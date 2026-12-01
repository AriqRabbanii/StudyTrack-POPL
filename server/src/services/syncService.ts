import crypto from 'node:crypto';
import { getSnapshot, saveDb, getDb } from '../store/db.js';
import type {
  Course,
  PomodoroSession,
  PomodoroSettings,
  StudyDataSnapshot,
  Task,
  WorkspaceSnapshot,
} from '../types.js';

const EPOCH = '1970-01-01T00:00:00.000Z';

type Entity = { id: string; updatedAt?: string; deletedAt?: string | null };

function timeOf(entity: Entity): number {
  const parsed = Date.parse(entity.updatedAt ?? EPOCH);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function normalizeEntity<T extends Entity>(entity: T): T {
  const updatedAt = entity.updatedAt && !Number.isNaN(Date.parse(entity.updatedAt))
    ? entity.updatedAt
    : EPOCH;
  return { ...entity, updatedAt };
}

interface MergeResult<T> {
  merged: T[];
  changed: boolean;
}

function mergeCollection<T extends Entity>(serverItems: T[], clientItems: T[]): MergeResult<T> {
  const map = new Map<string, T>();

  for (const raw of serverItems) {
    const item = normalizeEntity(raw);
    map.set(item.id, item);
  }

  let changed = false;

  for (const raw of clientItems) {
    const item = normalizeEntity(raw);
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      changed = true;
      continue;
    }
    if (timeOf(item) > timeOf(existing)) {
      map.set(item.id, item);
      changed = true;
    }
  }

  return { merged: [...map.values()], changed };
}

function mergeSettings(
  serverSettings: PomodoroSettings | null,
  clientSettings: PomodoroSettings | null,
): { merged: PomodoroSettings | null; changed: boolean } {
  if (!serverSettings && !clientSettings) return { merged: null, changed: false };
  if (!serverSettings) return { merged: clientSettings, changed: true };
  if (!clientSettings) return { merged: serverSettings, changed: false };

  const serverTime = Date.parse(serverSettings.updatedAt ?? EPOCH) || 0;
  const clientTime = Date.parse(clientSettings.updatedAt ?? EPOCH) || 0;
  if (clientTime > serverTime) return { merged: clientSettings, changed: true };
  return { merged: serverSettings, changed: false };
}

export interface SyncMutationResult {
  snapshot: WorkspaceSnapshot;
  changed: boolean;
}

export function mergeClientData(
  workspaceId: string,
  clientData: StudyDataSnapshot,
): SyncMutationResult {
  const snapshot = getSnapshot(workspaceId);
  const serverData = snapshot.data;

  const courses = mergeCollection<Course>(serverData.courses, clientData.courses);
  const tasks = mergeCollection<Task>(serverData.tasks, clientData.tasks);
  const sessions = mergeCollection<PomodoroSession>(serverData.sessions, clientData.sessions);
  const settings = mergeSettings(serverData.pomodoroSettings, clientData.pomodoroSettings);

  const changed =
    courses.changed || tasks.changed || sessions.changed || settings.changed;

  if (!changed) {
    return { snapshot, changed: false };
  }

  const next: WorkspaceSnapshot = {
    revision: snapshot.revision + 1,
    updatedAt: new Date().toISOString(),
    data: {
      courses: courses.merged,
      tasks: tasks.merged,
      sessions: sessions.merged,
      pomodoroSettings: settings.merged,
    },
  };

  const db = getDb();
  db.snapshots[workspaceId] = next;
  saveDb();
  return { snapshot: next, changed: true };
}

export interface ImportedRemoteCourse {
  externalId: string;
  name: string;
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  start: string;
  end: string;
  room: string;
  color?: string;
}

export interface ImportedRemoteTask {
  externalId: string;
  title: string;
  courseName?: string;
  deadline: string;
  priority?: 'rendah' | 'sedang' | 'tinggi';
  description?: string;
}

export interface ApplyIntegrationResult {
  coursesAdded: number;
  coursesUpdated: number;
  tasksAdded: number;
  tasksUpdated: number;
  snapshot: WorkspaceSnapshot;
}

const COURSE_COLORS = ['#2F5BEA', '#0E7C66', '#D64933', '#8A4FFF', '#C77700', '#0B7285'];

function nextColor(index: number): string {
  return COURSE_COLORS[index % COURSE_COLORS.length] ?? '#6366f1';
}

export function applyIntegrationItems(
  workspaceId: string,
  source: string,
  remoteCourses: ImportedRemoteCourse[],
  remoteTasks: ImportedRemoteTask[],
): ApplyIntegrationResult {
  const snapshot = getSnapshot(workspaceId);
  const now = new Date().toISOString();
  const courses = [...snapshot.data.courses];
  const tasks = [...snapshot.data.tasks];

  let coursesAdded = 0;
  let coursesUpdated = 0;
  let tasksAdded = 0;
  let tasksUpdated = 0;

  for (const remote of remoteCourses) {
    const existingIndex = courses.findIndex(
      (course) => course.source === source && course.externalId === remote.externalId,
    );
    if (existingIndex >= 0) {
      const existing = courses[existingIndex];
      if (existing.deletedAt) continue;
      courses[existingIndex] = {
        ...existing,
        name: remote.name,
        day: remote.day,
        start: remote.start,
        end: remote.end,
        room: remote.room,
        color: remote.color ?? existing.color,
        updatedAt: now,
      };
      coursesUpdated += 1;
    } else {
      courses.push({
        id: crypto.randomUUID(),
        name: remote.name,
        day: remote.day,
        start: remote.start,
        end: remote.end,
        room: remote.room,
        color: remote.color ?? nextColor(courses.length),
        source,
        externalId: remote.externalId,
        updatedAt: now,
        deletedAt: null,
      });
      coursesAdded += 1;
    }
  }

  for (const remote of remoteTasks) {
    const existingIndex = tasks.findIndex(
      (task) => task.source === source && task.externalId === remote.externalId,
    );
    const matchedCourse = remote.courseName
      ? courses.find(
          (course) =>
            !course.deletedAt &&
            course.name.trim().toLowerCase() === remote.courseName?.trim().toLowerCase(),
        )
      : undefined;

    if (existingIndex >= 0) {
      const existing = tasks[existingIndex];
      if (existing.deletedAt) continue;
      tasks[existingIndex] = {
        ...existing,
        title: remote.title,
        courseId: matchedCourse?.id ?? existing.courseId,
        courseLabel: remote.courseName ?? existing.courseLabel,
        deadline: remote.deadline,
        priority: remote.priority ?? existing.priority,
        updatedAt: now,
      };
      tasksUpdated += 1;
    } else {
      tasks.push({
        id: crypto.randomUUID(),
        title: remote.title,
        courseId: matchedCourse?.id ?? null,
        courseLabel: remote.courseName,
        deadline: remote.deadline,
        priority: remote.priority ?? 'sedang',
        status: 'belum',
        completedAt: null,
        source,
        externalId: remote.externalId,
        updatedAt: now,
        deletedAt: null,
      });
      tasksAdded += 1;
    }
  }

  const next: WorkspaceSnapshot = {
    revision: snapshot.revision + 1,
    updatedAt: now,
    data: {
      ...snapshot.data,
      courses,
      tasks,
    },
  };

  const db = getDb();
  db.snapshots[workspaceId] = next;
  saveDb();

  return { coursesAdded, coursesUpdated, tasksAdded, tasksUpdated, snapshot: next };
}
