// sw.js — only public app assets. One namespace per deployment path.
const CACHE_PREFIX = 'nee2p:' + self.registration.scope + ':';
const CACHE_VERSION = CACHE_PREFIX + 'v49-0.9.35';
const PRECACHE_URLS = [
  './',
  './index.html',
  './updates.html',
  './trust.html',
  './persistence.js',
  './tracker-rendezvous.js',
  './p2p-session.js',
  './net-probe.js',
  './shell.css',
  './manifest.json',
  './md5.js',
  './crypto.js',
  './privacy.jsx',
  './vendor/jsQR.js',
  './http-client.js',
  './ws-client.js',
  './transport.js',
  './push.js',
  './version.js',
  './webrtc.js',
  './i18n.js',
  './nee2p-ui.jsx',
  './nee2p-screens.jsx',
  './nee2p-app.jsx',
  './icons/icon-192.png',
  './icons/icon-512.png',
  // Vendored crypto + UI libraries (previously CDN, now self-hosted)
  './vendor/react.production.min.js',
  './vendor/react-dom.production.min.js',
  './vendor/babel.min.js',
  './vendor/argon2-bundled.min.js',
  './vendor/noble-ed25519.bundle.mjs',
  './vendor/mlkem.bundle.mjs',
  './vendor/bip39-en.js',
  './vendor/qrcode.min.js',
];

const assets = new Set(PRECACHE_URLS.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    // An incomplete install must not displace a working offline build.
    await cache.addAll([...assets].map(url => new Request(url, { cache: 'reload', credentials: 'omit' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if ((key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION) || /^nee2p-v\d+-/.test(key)) {
        await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  // Never cache room traffic, user-provided query parameters or remote content.
  if (!assets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const cached = await cache.match(url.href);
    if (cached) return cached;
    return fetch(request);
  })());
});

// Notifications do not carry message text, session IDs or keys.
self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('Nee2P', {
    body: /^ru/i.test(self.navigator.language) ? 'Новое сообщение' : 'New message',
    tag: 'nee2p', icon: './icons/icon-192.png', badge: './icons/icon-192.png',
    data: { url: self.registration.scope }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = self.registration.scope;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Prefer focusing an existing window on this app
    for (const client of all) {
      try {
        const u = new URL(client.url);
        if (u.origin === self.location.origin && [targetUrl, targetUrl + 'index.html'].includes(u.origin + u.pathname)) {
          await client.focus();
          return;
        }
      } catch {}
    }
    // No matching window — open one
    if (self.clients.openWindow) await self.clients.openWindow(targetUrl);
  })());
});
