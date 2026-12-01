import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { getDb, getSnapshot, saveDb } from '../store/db.js';
import type { Membership, StoredUser, Workspace } from '../types.js';

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 hari
const PASSWORD_KEY_LENGTH = 64;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export class AuthError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function hashCode(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, PASSWORD_KEY_LENGTH).toString('hex');
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getTokenSecret(): string {
  const db = getDb();
  if (env.AUTH_SECRET) return env.AUTH_SECRET;
  return db.meta.authSecret;
}

function base64UrlEncode(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

export function createAccessToken(userId: string): string {
  const payload = base64UrlEncode(
    JSON.stringify({ sub: userId, exp: Date.now() + TOKEN_TTL_MS }),
  );
  const signature = crypto
    .createHmac('sha256', getTokenSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyAccessToken(token: string): string | null {
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  const expected = crypto
    .createHmac('sha256', getTokenSecret())
    .update(payload)
    .digest('base64url');
  if (!safeCompare(signature, expected)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.sub;
  } catch {
    return null;
  }
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export function findUserById(userId: string): StoredUser | null {
  return getDb().users.find((user) => user.id === userId) ?? null;
}

export function findUserByEmail(email: string): StoredUser | null {
  const normalized = email.trim().toLowerCase();
  return getDb().users.find((user) => user.email === normalized) ?? null;
}

export function getMembership(userId: string): { membership: Membership; workspace: Workspace } | null {
  const db = getDb();
  const membership = db.memberships.find((item) => item.userId === userId);
  if (!membership) return null;
  const workspace = db.workspaces.find((item) => item.id === membership.workspaceId);
  if (!workspace) return null;
  return { membership, workspace };
}

export function ensureMembership(userId: string): { membership: Membership; workspace: Workspace } {
  const existing = getMembership(userId);
  if (existing) {
    getSnapshot(existing.workspace.id);
    return existing;
  }

  const db = getDb();
  const now = new Date().toISOString();
  const user = findUserById(userId);
  const workspace: Workspace = {
    id: crypto.randomUUID(),
    name: `Ruang ${user?.name ?? 'Belajar'}`,
    ownerId: userId,
    createdAt: now,
  };
  const membership: Membership = {
    workspaceId: workspace.id,
    userId,
    role: 'owner',
    joinedAt: now,
  };
  db.workspaces.push(workspace);
  db.memberships.push(membership);
  getSnapshot(workspace.id);
  saveDb();
  return { membership, workspace };
}

interface AuthResult {
  token: string;
  user: PublicUser;
  workspace: Workspace;
  role: Membership['role'];
}

export function registerUser(name: string, email: string, password: string): AuthResult {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = name.trim();

  if (findUserByEmail(normalizedEmail)) {
    throw new AuthError(409, 'EMAIL_TAKEN', 'Email sudah terdaftar. Silakan masuk.');
  }

  const db = getDb();
  const salt = crypto.randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const user: StoredUser = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: normalizedEmail,
    passwordHash: hashCode(password, salt),
    salt,
    createdAt: now,
  };
  db.users.push(user);
  saveDb();

  const { membership, workspace } = ensureMembership(user.id);
  return {
    token: createAccessToken(user.id),
    user: toPublicUser(user),
    workspace,
    role: membership.role,
  };
}

export function loginUser(email: string, password: string): AuthResult {
  const user = findUserByEmail(email);
  if (!user) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Email atau password salah.');
  }
  const hash = hashCode(password, user.salt);
  if (!safeCompare(hash, user.passwordHash)) {
    throw new AuthError(401, 'INVALID_CREDENTIALS', 'Email atau password salah.');
  }
  const { membership, workspace } = ensureMembership(user.id);
  return {
    token: createAccessToken(user.id),
    user: toPublicUser(user),
    workspace,
    role: membership.role,
  };
}
