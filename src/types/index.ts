/** 0 = Minggu, 1 = Senin, ... 6 = Sabtu (sama dengan Date.getDay()) */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SyncMeta {
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface Course extends SyncMeta {
  id: string;
  name: string;
  day: Weekday;
  start: string; // "HH:mm"
  end: string; // "HH:mm"
  room: string;
  color: string;
  source?: string;
  externalId?: string;
}
export type CourseInput = Omit<Course, 'id'>;

export type TaskStatus = 'belum' | 'dikerjakan' | 'selesai';
export type TaskPriority = 'rendah' | 'sedang' | 'tinggi';

export interface Task extends SyncMeta {
  id: string;
  title: string;
  courseId: string | null;
  courseLabel?: string;
  deadline: string; // "YYYY-MM-DD"
  priority: TaskPriority;
  status: TaskStatus;
  completedAt: string | null; // "YYYY-MM-DD"
  source?: string;
  externalId?: string;
}
export type TaskInput = Omit<Task, 'id' | 'completedAt'>;

export interface PomodoroSession extends SyncMeta {
  id: string;
  date: string; // "YYYY-MM-DD"
  minutes: number;
  taskId: string | null;
}

export type PomodoroMode = 'fokus' | 'istirahat';

export interface PomodoroSettings {
  focusMinutes: number;
  breakMinutes: number;
  updatedAt?: string;
}

export interface WeeklyPoint {
  label: string;
  menit: number;
  jam: number;
}

export type ChatRole = 'user' | 'model';

export interface ChatAttachmentMeta {
  name: string;
  size: number;
}

export interface PdfAttachmentPayload {
  name: string;
  mimeType: 'application/pdf';
  data: string;
  size: number;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: string;
  isError?: boolean;
  attachment?: ChatAttachmentMeta;
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface StudyContextPayload {
  currentDateLabel: string;
  currentTime: string;
  todayDayName: string;
  tasks: {
    id: string;
    title: string;
    courseName: string;
    deadline: string;
    deadlineLabel: string;
    priority: TaskPriority;
    status: TaskStatus;
  }[];
  courses: {
    id: string;
    name: string;
    dayName: string;
    start: string;
    end: string;
    room: string;
    isToday: boolean;
    isOngoing: boolean;
  }[];
  pomodoro: {
    todayMinutes: number;
    todaySessions: number;
    weeklyMinutes: number;
    weeklyHours: number;
    totalSessions: number;
    dailyBreakdown: { label: string; minutes: number }[];
  };
  taskStats: {
    total: number;
    pending: number;
    inProgress: number;
    done: number;
  };
}

/* ------------------------------------------------------------------ */
/* Hybrid storage & cloud sync                                         */
/* ------------------------------------------------------------------ */

export interface StudyDataSnapshot {
  courses: Course[];
  tasks: Task[];
  sessions: PomodoroSession[];
  pomodoroSettings: PomodoroSettings | null;
}

export interface CloudUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface WorkspaceInfo {
  id: string;
  name: string;
  role: 'owner' | 'member';
  revision?: number;
  updatedAt?: string;
}

export type CloudStatus = 'local' | 'connecting' | 'syncing' | 'synced' | 'error' | 'offline';

export interface CloudSyncState {
  user: CloudUser | null;
  workspace: WorkspaceInfo | null;
  status: CloudStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  pendingChanges: boolean;
  online: boolean;
}

export interface AuthResponse {
  token: string;
  user: CloudUser;
  workspace: WorkspaceInfo;
}

/* ------------------------------------------------------------------ */
/* Study rooms                                                         */
/* ------------------------------------------------------------------ */

export interface RoomMember {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  joinedAt: number;
}

export interface RoomTimerState {
  mode: PomodoroMode;
  running: boolean;
  durationSeconds: number;
  remainingSeconds: number;
  endsAt: number | null;
  round: number;
  updatedAt: number;
}

export interface RoomChatMessage {
  id: string;
  participantId: string;
  name: string;
  text: string;
  createdAt: number;
  system?: boolean;
}

export interface RoomState {
  code: string;
  name: string;
  hostId: string;
  createdAt: number;
  members: RoomMember[];
  timer: RoomTimerState;
  settings: { focusMinutes: number; breakMinutes: number };
  messages: RoomChatMessage[];
}

export interface RoomSummary {
  code: string;
  name: string;
  memberCount: number;
  hostName: string;
  mode: PomodoroMode;
  running: boolean;
  createdAt: number;
}

/* ------------------------------------------------------------------ */
/* Calendar & LMS integrations                                         */
/* ------------------------------------------------------------------ */

export type IntegrationCategory = 'calendar' | 'lms';

export interface IntegrationField {
  key: string;
  label: string;
  type: 'url' | 'text' | 'password' | 'number';
  required: boolean;
  placeholder?: string;
  help?: string;
}

export interface IntegrationProvider {
  id: string;
  name: string;
  category: IntegrationCategory;
  description: string;
  fields: IntegrationField[];
  docsUrl?: string;
}

export interface RemoteCourse {
  externalId: string;
  name: string;
  day: Weekday;
  start: string;
  end: string;
  room: string;
  color?: string;
}

export interface RemoteTask {
  externalId: string;
  title: string;
  courseName?: string;
  deadline: string;
  priority?: TaskPriority;
  description?: string;
}

export interface IntegrationPreview {
  provider: string;
  providerName: string;
  sourceLabel: string;
  fetchedAt: string;
  counts: { courses: number; tasks: number };
  warnings: string[];
  courses: RemoteCourse[];
  tasks: RemoteTask[];
}

export interface SavedIntegration {
  id: string;
  provider: string;
  providerName: string;
  category: IntegrationCategory;
  name: string;
  createdAt: string;
  lastSyncAt: string | null;
  lastStatus: 'never' | 'ok' | 'error';
  lastMessage: string;
}

/* ------------------------------------------------------------------ */
/* Smart reminders & PWA                                               */
/* ------------------------------------------------------------------ */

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
  updatedAt?: string;
}

export interface LocalReminder {
  key: string;
  title: string;
  body: string;
  url: string;
  tag: string;
}
