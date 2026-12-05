/* global self, URL */
// YuleCities service worker: shows push notifications and opens the page.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d;
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { title: 'YuleCities', body: e.data ? e.data.text() : '' };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || 'YuleCities', {
      body: d.body || '',
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: d.tag,
      data: { url: d.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin);
  // Only ever open our own pages.
  if (url.origin !== self.location.origin) return;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if (c.url === url.href && 'focus' in c) return c.focus();
      return self.clients.openWindow(url.href);
    }),
  );
});
