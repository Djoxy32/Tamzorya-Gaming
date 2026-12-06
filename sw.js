const V = 'tz-v12';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/core.js', 'js/public.js', 'js/spaces.js', 'js/admin.js', 'js/social.js', 'js/features.js', 'js/gamer.js', 'js/matches.js', 'js/tournoi.js', 'js/home.js', 'js/espace.js', 'css/espace.css', 'js/contests.js', 'js/gaming.js', 'js/business.js', 'js/platform.js', 'js/boot.js', 'manifest.webmanifest', 'icon-192.png', 'logo-icon.png', 'logo.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.searchParams.has('probe')) return;   // Supabase, CDN et test de connexion : réseau direct
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

// Notifications push (envoyées par la fonction send-push)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (_) { d = { title: 'TAMZORYA GAMING', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'TAMZORYA GAMING', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', data: { link: d.link || '#/notifications' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const link = (e.notification.data && e.notification.data.link) || '#/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const url = self.registration.scope + (String(link).startsWith('#') ? link : '#/'); if (cs.length) { cs[0].focus(); return cs[0].navigate(url); } return clients.openWindow(url); }));
});
