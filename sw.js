// Service Worker: App-Dateien offline verfügbar machen + Push-Erinnerungen anzeigen
const CACHE = 'watching-weekend-v14';
const FILES = ['./', './index.html', './style.css', './app.js', './manifest.json', './icons/icon-maskable-512.png',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // API-Aufrufe immer live
  e.respondWith(
    // no-cache: immer beim Server nachfragen, damit nach einem Update alle Dateien zusammenpassen
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});

// ---------- Push: Mitteilung 30 Minuten vor einem Event ----------
self.addEventListener('push', e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { title: 'Watching Weekend', body: e.data?.text() }; }
  e.waitUntil((async () => {
    await self.registration.showNotification(data.title || 'Watching Weekend', {
      body: data.body || '',
      icon: data.icon || 'icons/icon-192.png',   // Logo von Team/Sportart (Android); iPhone zeigt das App-Icon
      badge: 'icons/icon-192.png',
      tag: data.tag, renotify: true,
      data: { url: data.url || './' },
    });
    // Rotes Symbol mit Anzahl am App-Icon
    const open = await self.registration.getNotifications();
    if (self.navigator.setAppBadge) await self.navigator.setAppBadge(open.length || 1).catch(() => {});
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || './';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if ('focus' in w) { await w.navigate?.(url).catch(() => {}); return w.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
