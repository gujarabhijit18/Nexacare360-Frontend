// NexaCare 360 Web Push Notification Service Worker
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    try {
      data = { title: 'NexaCare 360 Notification', message: event.data ? event.data.text() : '' };
    } catch {
      data = { title: 'NexaCare 360 Notification', message: 'You have a new update.' };
    }
  }

  const title = data.title || 'NexaCare 360 Alert';
  const options = {
    body: data.message || data.body || 'You have a new notification in NexaCare 360.',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: data.tag || 'nexacare-notification',
    data: data,
    vibrate: [200, 100, 200],
    requireInteraction: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || '/notifications';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes('/notifications') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});
