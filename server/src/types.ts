export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SyncMeta {
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface Course extends SyncMeta {
  id: string;
  name: string;
  day: Weekday;
  start: string;
  end: string;
  room: string;
  color: string;
  source?: string;
  externalId?: string;
}

export type TaskStatus = 'belum' | 'dikerjakan' | 'selesai';
export type TaskPriority = 'rendah' | 'sedang' | 'tinggi';

export interface Task extends SyncMeta {
  id: string;
  title: string;
  courseId: string | null;
  courseLabel?: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  completedAt: string | null;
  source?: string;
  externalId?: string;
}

export interface PomodoroSession extends SyncMeta {
  id: string;
  date: string;
  minutes: number;
  taskId: string | null;
}

export interface PomodoroSettings {
  focusMinutes: number;
  breakMinutes: number;
  updatedAt?: string;
}

export interface StudyDataSnapshot {
  courses: Course[];
  tasks: Task[];
  sessions: PomodoroSession[];
  pomodoroSettings: PomodoroSettings | null;
}

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
}

export interface Membership {
  workspaceId: string;
  userId: string;
  role: 'owner' | 'member';
  joinedAt: string;
}

export interface WorkspaceSnapshot {
  revision: number;
  updatedAt: string;
  data: StudyDataSnapshot;
}

export interface SavedIntegrationRecord {
  id: string;
  workspaceId: string;
  provider: string;
  name: string;
  configEnc: string;
  createdAt: string;
  lastSyncAt: string | null;
  lastStatus: 'never' | 'ok' | 'error';
  lastMessage: string;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent: string;
  createdAt: string;
}

export interface ReminderPreferences {
  enabled: boolean;
  taskLeadHours: {
    tinggi: number;
    sedang: number;
    rendah: number;
  };
  classLeadMinutes: number;
  dailySummary: boolean;
  dailySummaryTime: string;
  dailyGoalMinutes: number;
  quietStart: string;
  quietEnd: string;
  timeZone: string;
  updatedAt: string;
}

export interface DbData {
  meta: {
    authSecret: string;
    vapidPublicKey: string;
    vapidPrivateKey: string;
    createdAt: string;
  };
  users: StoredUser[];
  workspaces: Workspace[];
  memberships: Membership[];
  snapshots: Record<string, WorkspaceSnapshot>;
  integrations: SavedIntegrationRecord[];
  pushSubscriptions: PushSubscriptionRecord[];
  reminderPreferences: Record<string, ReminderPreferences>;
  reminderLog: Record<string, string>;
}
