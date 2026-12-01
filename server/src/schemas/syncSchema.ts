import { z } from 'zod';

const syncMetaSchema = z.object({
  updatedAt: z.string().max(40).optional(),
  deletedAt: z.string().max(40).nullable().optional(),
});

const weekdaySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const courseSchema = syncMetaSchema.extend({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(160),
  day: weekdaySchema,
  start: z.string().max(5),
  end: z.string().max(5),
  room: z.string().max(120),
  color: z.string().max(32),
  source: z.string().max(60).optional(),
  externalId: z.string().max(240).optional(),
});

export const taskSchema = syncMetaSchema.extend({
  id: z.string().min(1).max(120),
  title: z.string().min(1).max(300),
  courseId: z.string().max(120).nullable(),
  courseLabel: z.string().max(160).optional(),
  deadline: z.string().max(20),
  priority: z.enum(['rendah', 'sedang', 'tinggi']),
  status: z.enum(['belum', 'dikerjakan', 'selesai']),
  completedAt: z.string().max(20).nullable(),
  source: z.string().max(60).optional(),
  externalId: z.string().max(240).optional(),
});

export const sessionSchema = syncMetaSchema.extend({
  id: z.string().min(1).max(120),
  date: z.string().max(20),
  minutes: z.number().int().min(0).max(1440),
  taskId: z.string().max(120).nullable(),
});

export const pomodoroSettingsSchema = z.object({
  focusMinutes: z.number().int().min(1).max(120),
  breakMinutes: z.number().int().min(1).max(120),
  updatedAt: z.string().max(40).optional(),
});

export const syncDataSchema = z.object({
  courses: z.array(courseSchema).max(3000).default([]),
  tasks: z.array(taskSchema).max(5000).default([]),
  sessions: z.array(sessionSchema).max(10000).default([]),
  pomodoroSettings: pomodoroSettingsSchema.nullable().optional().default(null),
});

export const syncRequestSchema = z.object({
  data: syncDataSchema,
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(80, 'Nama maksimal 80 karakter.'),
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(160),
  password: z
    .string()
    .min(8, 'Password minimal 8 karakter.')
    .max(128, 'Password maksimal 128 karakter.'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.').max(160),
  password: z.string().min(1, 'Password wajib diisi.').max(128),
});
