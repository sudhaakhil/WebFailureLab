/* =========================================================
   sw.js - Service Worker for WebFailure Lab.
   Served from /sw.js so its scope is the whole site.

   Strategies:
   - App shell (HTML/CSS/JS): pre-cached on install,
     network-first with cache fallback.
   - Chart.js (CDN): stale-while-revalidate.
   - /api/demo/catalog: network-first, falls back to cache
     (used by the offline-fallback demo).
   - All other /api/ calls (simulations, history, stats):
     NOT intercepted, so their results are always real.
   ========================================================= */
const VERSION = 'wfl-v1';
const SHELL_CACHE = `${VERSION}-shell`;
const DATA_CACHE = 'wfl-data-v1';
const SHELL = [
  '/',
  '/static/css/style.css',
  '/static/js/app.js',
  '/static/js/analytics.js',
  '/static/js/simulator.js',
];
const CDN_HOSTS = ['cdn.jsdelivr.net'];

const OFFLINE_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline - WebFailure Lab</title><style>body{font-family:system-ui,Segoe UI,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#0a0a0a;color:#fafafa}
div{max-width:420px;padding:24px;text-align:center}button{margin-top:16px;padding:8px 16px;border-radius:8px;border:1px solid #fafafa;background:#fafafa;color:#0a0a0a;cursor:pointer}</style></head>
<body><div><h1>You are offline</h1><p>WebFailure Lab could not reach the network and no cached copy of this page exists yet. Reconnect and reload.</p>
<button onclick="location.reload()">Retry</button></div></body></html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('wfl-') && k !== SHELL_CACHE && k !== DATA_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function withHeader(response, name, value) {
  const headers = new Headers(response.headers);
  headers.set(name, value);
  return response.blob().then((body) => new Response(body, { status: response.status, statusText: response.statusText, headers }));
}

async function networkFirst(request, cacheName, cacheKey) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(cacheKey || request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(cacheKey || request);
    if (cached) return withHeader(cached, 'X-Served-By', 'service-worker-cache');
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => { if (response.ok || response.type === 'opaque') cache.put(request, response.clone()); return response; })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Chart.js from CDN: cache it so charts work offline after the first visit.
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (url.pathname === '/api/demo/catalog') {
    event.respondWith(networkFirst(request, DATA_CACHE, '/api/demo/catalog'));
    return;
  }
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return;   // keep simulations real

  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirst(request, SHELL_CACHE, '/').catch(() =>
        new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
    );
    return;
  }
  if (url.pathname.startsWith('/static/')) {
    // Network-first so code edits show immediately; cache is the offline fallback.
    event.respondWith(networkFirst(request, SHELL_CACHE));
  }
});
