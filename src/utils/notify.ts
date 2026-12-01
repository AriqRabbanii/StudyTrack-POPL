export async function showBrowserNotification(
  title: string,
  options: { body: string; tag?: string; url?: string; icon?: string },
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const payload: NotificationOptions = {
    body: options.body,
    icon: options.icon ?? '/pwa-192.png',
    badge: '/pwa-192.png',
    tag: options.tag,
    data: { url: options.url ?? '/' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, payload);
        return true;
      }
    }
    new Notification(title, payload);
    return true;
  } catch {
    return false;
  }
}
