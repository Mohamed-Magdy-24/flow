/*
 * Flow Web Push service worker.
 *
 * Deliberately narrow: it shows push notifications and routes a click back
 * into Flow. It caches nothing — no app shell, no API responses — so it can
 * never serve a stale release or hold paper data on the device. It is only
 * registered after the person explicitly enables notifications on the
 * notification preferences screen (see src/shared/push/web-push.ts).
 */

var DEFAULT_PATH = '/notifications';
var MAX_TITLE = 120;
var MAX_BODY = 300;

/*
 * A notification may only ever open a path on this origin. Anything else —
 * another host, a protocol-relative or backslash trick, a javascript: URL —
 * falls back to the notifications screen. Mirrored by safeNotificationPath
 * in src/shared/push/web-push.ts, where it is unit-tested.
 */
function safePath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return DEFAULT_PATH;
  if (value.indexOf('\\') !== -1) return DEFAULT_PATH;
  try {
    var url = new URL(value, self.location.origin);
    if (url.origin !== self.location.origin) return DEFAULT_PATH;
    return url.pathname + url.search + url.hash;
  } catch (err) {
    return DEFAULT_PATH;
  }
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
  var payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (err) {
    payload = {};
  }
  if (!payload || typeof payload !== 'object') payload = {};
  var data = payload.data && typeof payload.data === 'object' ? payload.data : {};
  // Generic fallback: a push with no readable payload still says something
  // true and carries no paper detail.
  var title = cleanText(payload.title, MAX_TITLE) || 'Flow';
  var body = cleanText(payload.body, MAX_BODY);
  var path = safePath(data.url || payload.url);
  var options = {
    body: body,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    data: { url: path },
  };
  var tag = cleanText(data.tag || payload.tag, 128);
  if (tag) options.tag = tag;
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var path = safePath(event.notification.data && event.notification.data.url);
  var target = new URL(path, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clients) {
      for (var i = 0; i < clients.length; i += 1) {
        var client = clients[i];
        var clientUrl;
        try {
          clientUrl = new URL(client.url);
        } catch (err) {
          continue;
        }
        if (clientUrl.origin !== self.location.origin) continue;
        // Focus the tab the person already has; move it to the paper.
        var focused = 'focus' in client ? client.focus() : Promise.resolve(client);
        return Promise.resolve(focused)
          .then(function (focusedClient) {
            var dest = focusedClient || client;
            if (dest.url !== target && 'navigate' in dest) return dest.navigate(target);
            return dest;
          })
          .catch(function () {
            return self.clients.openWindow(path);
          });
      }
      return self.clients.openWindow(path);
    }),
  );
});

/*
 * The browser rotated the subscription (key change, expiry). Resubscribe
 * with the same options and tell any open Flow tab, which re-registers the
 * new endpoint with the server under the signed-in account. The worker
 * itself holds no credential and never calls the API.
 */
self.addEventListener('pushsubscriptionchange', function (event) {
  var options = event.oldSubscription && event.oldSubscription.options;
  if (!options) return;
  event.waitUntil(
    self.registration.pushManager
      .subscribe(options)
      .then(function () {
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      })
      .then(function (clients) {
        clients.forEach(function (client) {
          client.postMessage({ type: 'flow-push-subscription-changed' });
        });
      })
      .catch(function () {
        /* The preferences screen re-checks state on its next visit. */
      }),
  );
});
