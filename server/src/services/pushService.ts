import crypto from 'node:crypto';
import * as webpush from 'web-push';
import { env } from '../config/env.js';
import { getDb, saveDb } from '../store/db.js';
import type { PushSubscriptionRecord } from '../types.js';

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let publicKey = '';

export function initPushService(): void {
  const db = getDb();
  let vapidPublic = env.VAPID_PUBLIC_KEY || db.meta.vapidPublicKey;
  let vapidPrivate = env.VAPID_PRIVATE_KEY || db.meta.vapidPrivateKey;

  if (!vapidPublic || !vapidPrivate) {
    const generated = webpush.generateVAPIDKeys();
    vapidPublic = generated.publicKey;
    vapidPrivate = generated.privateKey;
    db.meta.vapidPublicKey = vapidPublic;
    db.meta.vapidPrivateKey = vapidPrivate;
    saveDb();
    console.log('[StudyTrack Push] VAPID key baru dibuat dan disimpan di data store.');
  }

  webpush.setVapidDetails(env.VAPID_SUBJECT, vapidPublic, vapidPrivate);
  publicKey = vapidPublic;
}

export function getVapidPublicKey(): string {
  return publicKey || getDb().meta.vapidPublicKey;
}

export function getPushState(): { configured: boolean; subscriptions: number } {
  return {
    configured: Boolean(getVapidPublicKey()),
    subscriptions: getDb().pushSubscriptions.length,
  };
}

export async function sendPushToSubscription(
  record: PushSubscriptionRecord,
  payload: PushPayload,
): Promise<boolean> {
  try {
    await webpush.sendNotification(
      {
        endpoint: record.endpoint,
        expirationTime: record.expirationTime,
        keys: record.keys,
      },
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url ?? '/',
        tag: payload.tag ?? 'studytrack',
        icon: '/pwa-192.png',
        badge: '/pwa-192.png',
      }),
      { TTL: 60 * 60 * 12, urgency: 'normal' },
    );
    return true;
  } catch (err) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      const db = getDb();
      db.pushSubscriptions = db.pushSubscriptions.filter((item) => item.id !== record.id);
      saveDb();
    } else {
      console.error(
        '[StudyTrack Push] Gagal mengirim notifikasi:',
        err instanceof Error ? err.message : err,
      );
    }
    return false;
  }
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  const subscriptions = getDb().pushSubscriptions.filter((item) => item.userId === userId);
  let sent = 0;
  for (const subscription of subscriptions) {
    const ok = await sendPushToSubscription(subscription, payload);
    if (ok) sent += 1;
  }
  return sent;
}

export interface BrowserPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export function saveSubscription(
  userId: string,
  subscription: BrowserPushSubscription,
  userAgent: string,
): void {
  const db = getDb();
  const existing = db.pushSubscriptions.find(
    (item) => item.userId === userId && item.endpoint === subscription.endpoint,
  );
  if (existing) {
    existing.keys = subscription.keys;
    existing.expirationTime = subscription.expirationTime ?? null;
    existing.userAgent = userAgent.slice(0, 250);
  } else {
    const userSubs = db.pushSubscriptions.filter((item) => item.userId === userId);
    if (userSubs.length >= 10) {
      const oldest = userSubs.sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
      db.pushSubscriptions = db.pushSubscriptions.filter((item) => item.id !== oldest?.id);
    }
    db.pushSubscriptions.push({
      id: crypto.randomUUID(),
      userId,
      endpoint: subscription.endpoint,
      expirationTime: subscription.expirationTime ?? null,
      keys: subscription.keys,
      userAgent: userAgent.slice(0, 250),
      createdAt: new Date().toISOString(),
    });
  }
  saveDb();
}

export function removeSubscription(userId: string, endpoint: string): boolean {
  const db = getDb();
  const before = db.pushSubscriptions.length;
  db.pushSubscriptions = db.pushSubscriptions.filter(
    (item) => !(item.userId === userId && item.endpoint === endpoint),
  );
  if (db.pushSubscriptions.length !== before) {
    saveDb();
    return true;
  }
  return false;
}

export function countSubscriptions(userId: string): number {
  return getDb().pushSubscriptions.filter((item) => item.userId === userId).length;
}
