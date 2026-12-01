import type { ReminderPreferences } from '../types';
import { apiUrl } from '../config/runtime';
import { cloudSyncService } from './CloudSyncService';

export interface NotificationStatus {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  pushConfigured: boolean;
  subscriptions: number;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Browser ini belum mendukung service worker.');
  }
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 6000)),
  ]);
  if (!registration) {
    throw new Error(
      'Service worker PWA belum aktif. Jalankan versi build (npm run build && npm run preview) atau muat ulang halaman.',
    );
  }
  return registration;
}

export class NotificationService {
  get supported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window
    );
  }

  get permission(): NotificationPermission | 'unsupported' {
    return this.supported ? Notification.permission : 'unsupported';
  }

  async requestPermission(): Promise<NotificationPermission> {
    if (!this.supported) {
      throw new Error('Browser ini tidak mendukung notifikasi web.');
    }
    if (Notification.permission === 'granted') return 'granted';
    const result = await Notification.requestPermission();
    if (result !== 'granted') {
      throw new Error('Izin notifikasi ditolak. Aktifkan lewat pengaturan browser.');
    }
    return result;
  }

  async getSubscription(): Promise<PushSubscription | null> {
    if (!this.supported) return null;
    try {
      const registration = await getServiceWorkerRegistration();
      return await registration.pushManager.getSubscription();
    } catch {
      return null;
    }
  }

  async fetchStatus(): Promise<NotificationStatus> {
    const base: NotificationStatus = {
      supported: this.supported,
      permission: this.permission,
      subscribed: false,
      pushConfigured: false,
      subscriptions: 0,
    };

    if (!this.supported) return base;

    const subscription = await this.getSubscription();
    base.subscribed = Boolean(subscription);

    const state = cloudSyncService.getState();
    if (!state.user) return base;

    try {
      const status = await cloudSyncService.authorizedRequest<{
        configured: boolean;
        subscriptions: number;
        preferences: ReminderPreferences;
      }>('/api/notifications/status');
      base.pushConfigured = status.configured;
      base.subscriptions = status.subscriptions;
      base.subscribed = status.subscriptions > 0 || Boolean(subscription);
      return base;
    } catch {
      return base;
    }
  }

  async subscribe(): Promise<NotificationStatus> {
    if (!this.supported) {
      throw new Error('Browser ini tidak mendukung notifikasi web.');
    }
    if (!cloudSyncService.getState().user) {
      throw new Error('Masuk ke akun cloud terlebih dahulu agar pengingat bisa dikirim antar perangkat.');
    }

    await this.requestPermission();
    const keyRes = await fetch(apiUrl('/api/notifications/vapid-public-key'));
    if (!keyRes.ok) throw new Error('Gagal mengambil kunci push dari server.');
    const keyData = (await keyRes.json()) as { publicKey?: string };
    if (!keyData.publicKey) {
      throw new Error('Push notification belum dikonfigurasi di server.');
    }

    const registration = await getServiceWorkerRegistration();
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey) as BufferSource,
      });
    }

    const json = subscription.toJSON() as {
      endpoint?: string;
      expirationTime?: number | null;
      keys?: { p256dh?: string; auth?: string };
    };
    if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
      throw new Error('Langganan push dari browser tidak lengkap.');
    }

    await cloudSyncService.authorizedRequest('/api/notifications/subscribe', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: json.endpoint,
        expirationTime: json.expirationTime ?? null,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      }),
    });

    return this.fetchStatus();
  }

  async unsubscribe(): Promise<NotificationStatus> {
    const subscription = await this.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      try {
        await cloudSyncService.authorizedRequest('/api/notifications/unsubscribe', {
          method: 'POST',
          body: JSON.stringify({ endpoint }),
        });
      } catch {
        // tetap lanjut membatalkan langganan browser
      }
      await subscription.unsubscribe();
    }
    return this.fetchStatus();
  }

  async sendTest(): Promise<void> {
    await cloudSyncService.authorizedRequest('/api/notifications/test', { method: 'POST' });
  }

  async fetchPreferences(): Promise<ReminderPreferences | null> {
    if (!cloudSyncService.getState().user) return null;
    try {
      const data = await cloudSyncService.authorizedRequest<{
        preferences: ReminderPreferences;
      }>('/api/notifications/preferences');
      return data.preferences;
    } catch {
      return null;
    }
  }

  async savePreferences(prefs: ReminderPreferences): Promise<ReminderPreferences> {
    if (!cloudSyncService.getState().user) return prefs;
    const data = await cloudSyncService.authorizedRequest<{ preferences: ReminderPreferences }>(
      '/api/notifications/preferences',
      { method: 'PUT', body: JSON.stringify(prefs) },
    );
    return data.preferences;
  }
}

export const notificationService = new NotificationService();
