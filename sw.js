'use strict';
/* Trzyma pliki apki, żeby otwierała się bez sieci, i pokazuje powiadomienia. Odpowiedzi GitHuba nigdy tu nie trafiają. */
const CACHE = 'lisciki-1', FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-180.png'];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lisciki-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin;
  if (e.request.method !== 'GET' || !(own || FONTS.includes(u.origin))) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request, { ignoreSearch: own });
    if (hit && u.origin === FONTS[1]) return hit;
    const net = fetch(e.request, own ? { cache: 'no-cache' } : {}).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!hit) return net;
    net.catch(() => {});                                   // sieć ma 3 sekundy, potem wersja z telefonu
    return Promise.race([net.catch(() => hit), new Promise(ok => setTimeout(ok, 3000, hit))]);
  })());
});

self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch { /* pusty push: ogólny tekst */ }
  const title = { reply: 'Nowa odpowiedź', letter: 'Nowy liścik', test: 'Powiadomienia działają' }[m.kind] || 'Liściki';
  e.waitUntil((async () => {
    await self.registration.showNotification(title, { body: [m.title, m.text].filter(Boolean).join('\n') || 'Zajrzyj do skrzynki.', icon: 'icon-180.png', tag: m.n ? 'l-' + m.n : 'lisciki', data: { go: m.n ? '#l-' + m.n : '#' } });
    for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({});
    if (m.kind !== 'test') await self.navigator.setAppBadge?.((await self.registration.getNotifications()).length || 1);
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = e.notification.data?.go || '#';
  e.waitUntil((async () => {
    const [c] = await self.clients.matchAll({ type: 'window' });
    if (c) { c.postMessage({ go }); return c.focus(); }
    return self.clients.openWindow('./' + go);
  })());
});
