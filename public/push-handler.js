/* Service worker tambahan untuk Web Push.
 * Diimpor oleh service worker Workbox (generateSW) melalui importScripts.
 */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'StudyTrack',
    body: 'Ada pengingat baru untukmu.',
    url: '/',
    tag: 'studytrack',
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/pwa-192.png',
      badge: payload.badge || '/pwa-192.png',
      tag: payload.tag || 'studytrack',
      data: { url: payload.url || '/' },
      vibrate: [90, 40, 90],
      renotify: true,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of allClients) {
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === self.location.origin) {
            await client.focus();
            if ('navigate' in client && typeof client.navigate === 'function') {
              try {
                await client.navigate(targetUrl);
              } catch {
                // navigasi lintas-origin tidak diizinkan; fokus saja
              }
            }
            return;
          }
        } catch {
          // lanjut ke klien berikutnya
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});
