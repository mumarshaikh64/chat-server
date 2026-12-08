self.addEventListener('push', (event) => {
  let data = { title: 'New Message', body: 'You have a new message' };
  try {
    if (event.data) data = event.data.json();
  } catch (_) {}

  event.waitUntil(
    self.registration.showNotification(data.title || 'Chat App', {
      body: data.body || '',
      vibrate: [200, 100, 200],
      tag: data.chatId || 'chat-msg',
      renotify: true,
      data: data,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('/');
    })
  );
});
