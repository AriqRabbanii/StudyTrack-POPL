import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import type { DbData, WorkspaceSnapshot } from '../types.js';

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_DIR = env.DATA_DIR ? path.resolve(env.DATA_DIR) : DEFAULT_DATA_DIR;
const DB_FILE = path.join(DATA_DIR, 'studytrack.json');

function emptySnapshot(): WorkspaceSnapshot {
  return {
    revision: 0,
    updatedAt: new Date().toISOString(),
    data: {
      courses: [],
      tasks: [],
      sessions: [],
      pomodoroSettings: null,
    },
  };
}

function createDefaultDb(): DbData {
  return {
    meta: {
      authSecret: crypto.randomBytes(48).toString('base64url'),
      vapidPublicKey: '',
      vapidPrivateKey: '',
      createdAt: new Date().toISOString(),
    },
    users: [],
    workspaces: [],
    memberships: [],
    snapshots: {},
    integrations: [],
    pushSubscriptions: [],
    reminderPreferences: {},
    reminderLog: {},
  };
}

function loadDb(): DbData {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const fresh = createDefaultDb();
      persistDb(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DbData>;
    const fallback = createDefaultDb();
    return {
      ...fallback,
      ...parsed,
      meta: { ...fallback.meta, ...(parsed.meta ?? {}) },
      users: parsed.users ?? [],
      workspaces: parsed.workspaces ?? [],
      memberships: parsed.memberships ?? [],
      snapshots: parsed.snapshots ?? {},
      integrations: parsed.integrations ?? [],
      pushSubscriptions: parsed.pushSubscriptions ?? [],
      reminderPreferences: parsed.reminderPreferences ?? {},
      reminderLog: parsed.reminderLog ?? {},
    };
  } catch (err) {
    console.error(
      '[StudyTrack Store] Gagal membaca data, memulai store baru:',
      err instanceof Error ? err.message : err,
    );
    return createDefaultDb();
  }
}

function persistDb(data: DbData): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error(
      '[StudyTrack Store] Gagal menyimpan data:',
      err instanceof Error ? err.message : err,
    );
  }
}

const db = loadDb();

if (!db.meta.authSecret && env.AUTH_SECRET) {
  db.meta.authSecret = env.AUTH_SECRET;
}
if (!db.meta.authSecret) {
  db.meta.authSecret = crypto.randomBytes(48).toString('base64url');
}

export function getDb(): DbData {
  return db;
}

export function saveDb(): void {
  persistDb(db);
}

export function getSnapshot(workspaceId: string): WorkspaceSnapshot {
  if (!db.snapshots[workspaceId]) {
    db.snapshots[workspaceId] = emptySnapshot();
    saveDb();
  }
  return db.snapshots[workspaceId];
}

export function setSnapshot(workspaceId: string, snapshot: WorkspaceSnapshot): void {
  db.snapshots[workspaceId] = snapshot;
  saveDb();
}

export function createEmptySnapshot(): WorkspaceSnapshot {
  return emptySnapshot();
}

export function getDataDir(): string {
  return DATA_DIR;
}
