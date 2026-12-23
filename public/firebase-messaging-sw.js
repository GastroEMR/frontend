/* Firebase Cloud Messaging service worker — shows the push, opens its page on click.
 *
 * The page registers this file through Firebase's `register()`
 * (src/firebase/registerMessaging.js). No Firebase SDK here on purpose: a plain
 * `push` handler is all a notification needs, and it keeps the web config out
 * of `public/`. The payload is FCM's JSON: `{ notification: {title, body}, data }`.
 * Pushes never name the patient (docs/notifications.md in the backend) — the
 * page behind the click does. Both portals use this worker: `data.url` (an
 * app path the backend chose) says where the click lands.
 */

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    return;
  }
  const { title = 'GastroEMR', body = '' } = payload.notification || {};
  event.waitUntil(
    Promise.all([
      // No `icon`: GNOME (and others) draw a notification's image IN PLACE of
      // the browser's own icon, which is how the user tells where it came from.
      self.registration.showNotification(title, { body, data: payload.data || {} }),
      // Open tabs refresh their bell now rather than on next focus.
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((windows) => windows.forEach((client) => client.postMessage({ type: 'push' }))),
    ]),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = event.notification.data?.url;
  // Same-origin paths only: the URL comes from our backend, but a worker never
  // opens anything else.
  const isAppPath = typeof path === 'string' && path.startsWith('/') && !path.startsWith('//');
  const target = new URL(isAppPath ? path : '/', self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === target.origin);
      if (!open) return self.clients.openWindow(target.href);
      return open.focus().then((client) => client.navigate(target.href));
    }),
  );
});
