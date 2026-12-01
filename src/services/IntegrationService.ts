import type {
  IntegrationPreview,
  IntegrationProvider,
  RemoteCourse,
  RemoteTask,
  SavedIntegration,
} from '../types';
import { apiUrl } from '../config/runtime';
import { scheduleService, taskService } from './index';
import { cloudSyncService } from './CloudSyncService';

export interface SavedIntegrationResponse {
  integration: SavedIntegration;
  preview?: { counts: { courses: number; tasks: number }; warnings: string[] };
}

export interface IntegrationSyncResponse {
  ok: boolean;
  imported: {
    coursesAdded: number;
    coursesUpdated: number;
    tasksAdded: number;
    tasksUpdated: number;
  };
  warnings: string[];
  revision: number;
  updatedAt: string;
}

export class IntegrationService {
  private providersCache: IntegrationProvider[] | null = null;

  async getProviders(): Promise<IntegrationProvider[]> {
    if (this.providersCache) return this.providersCache;
    const res = await fetch(apiUrl('/api/integrations/providers'));
    if (!res.ok) throw new Error('Gagal memuat daftar integrasi.');
    const data = (await res.json()) as { providers: IntegrationProvider[] };
    this.providersCache = data.providers;
    return data.providers;
  }

  async preview(provider: string, config: Record<string, string>): Promise<IntegrationPreview> {
    const res = await fetch(apiUrl('/api/integrations/preview'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, config }),
    });
    const data = (await res.json().catch(() => ({}))) as IntegrationPreview & {
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(data.error?.message ?? 'Gagal mengambil data dari layanan eksternal.');
    }
    return data;
  }

  async listSaved(): Promise<SavedIntegration[]> {
    const data = await cloudSyncService.authorizedRequest<{ integrations: SavedIntegration[] }>(
      '/api/integrations',
    );
    return data.integrations;
  }

  async save(
    provider: string,
    name: string,
    config: Record<string, string>,
  ): Promise<SavedIntegrationResponse> {
    return cloudSyncService.authorizedRequest<SavedIntegrationResponse>('/api/integrations', {
      method: 'POST',
      body: JSON.stringify({ provider, name, config }),
    });
  }

  async remove(id: string): Promise<void> {
    await cloudSyncService.authorizedRequest<{ ok: boolean }>(`/api/integrations/${id}`, {
      method: 'DELETE',
    });
  }

  async sync(id: string): Promise<IntegrationSyncResponse> {
    return cloudSyncService.authorizedRequest<IntegrationSyncResponse>(
      `/api/integrations/${id}/sync`,
      { method: 'POST' },
    );
  }

  /**
   * Impor hasil preview ke localStorage (mode lokal / belum login).
   * Duplikat dicegah lewat kombinasi source + externalId.
   */
  importLocally(preview: IntegrationPreview): {
    coursesAdded: number;
    tasksAdded: number;
    skipped: number;
  } {
    const source = preview.provider;
    const rawCourses = scheduleService.getAllRaw();
    const rawTasks = taskService.getAllRaw();
    const existingCourseKeys = new Set(
      rawCourses.filter((item) => item.source === source).map((item) => item.externalId),
    );
    const existingTaskKeys = new Set(
      rawTasks.filter((item) => item.source === source).map((item) => item.externalId),
    );

    const courseInputs = preview.courses
      .filter((course: RemoteCourse) => !existingCourseKeys.has(course.externalId))
      .map((course) => ({
        name: course.name,
        day: course.day,
        start: course.start,
        end: course.end,
        room: course.room,
        color: course.color ?? '#6366f1',
        source,
        externalId: course.externalId,
        deletedAt: null,
      }));

    const addedCourses = scheduleService.addMany(courseInputs);

    const courseByName = new Map(
      [...rawCourses, ...addedCourses]
        .filter((course) => !course.deletedAt)
        .map((course) => [course.name.trim().toLowerCase(), course]),
    );

    const taskInputs = preview.tasks
      .filter((task: RemoteTask) => !existingTaskKeys.has(task.externalId))
      .map((task) => {
        const matched = task.courseName
          ? courseByName.get(task.courseName.trim().toLowerCase())
          : undefined;
        return {
          title: task.title,
          courseId: matched?.id ?? null,
          courseLabel: task.courseName,
          deadline: task.deadline,
          priority: task.priority ?? 'sedang',
          status: 'belum' as const,
          completedAt: null,
          source,
          externalId: task.externalId,
          deletedAt: null,
        };
      });

    const addedTasks = taskService.addMany(taskInputs);

    return {
      coursesAdded: addedCourses.length,
      tasksAdded: addedTasks.length,
      skipped: preview.courses.length + preview.tasks.length - addedCourses.length - addedTasks.length,
    };
  }
}

export const integrationService = new IntegrationService();
