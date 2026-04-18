// Push event handler — imported by Workbox-generated service worker.
// This file is loaded via workbox.importScripts in vite.config.ts.
/* eslint-disable no-restricted-globals */

self.addEventListener("push", (event) => {
  let payload = {
    title: "Bildirim",
    body: "",
    url: "/panel",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: undefined,
  };

  try {
    if (event.data) {
      const data = event.data.json();
      payload = { ...payload, ...data };
    }
  } catch (e) {
    try {
      payload.body = event.data ? event.data.text() : "";
    } catch (_) {
      /* ignore */
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || "/icon-192.png",
    badge: payload.badge || "/icon-192.png",
    tag: payload.tag,
    renotify: Boolean(payload.tag),
    data: { url: payload.url || "/panel" },
    vibrate: [120, 60, 120],
    requireInteraction: false,
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/panel";

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      // Focus an existing tab on the same origin if possible
      for (const client of allClients) {
        try {
          const url = new URL(client.url);
          const target = new URL(targetUrl, self.location.origin);
          if (url.origin === target.origin) {
            await client.focus();
            if ("navigate" in client) {
              await client.navigate(target.href);
            }
            return;
          }
        } catch (_) {
          /* ignore */
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});
