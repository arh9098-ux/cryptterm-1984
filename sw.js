// CryptTerm 1984 service worker. Lives in public/ so Vite copies it to dist/ untouched.
// Strategy:
//  - install: precache the app shell, including the hashed JS/CSS bundles that index.html references
//  - navigation requests: network-first, fall back to the cached page when offline
//  - same-origin static assets: cache-first, cached dynamically on first fetch
// Bump CACHE_VERSION to drop old caches after a deploy that needs a clean slate.

const CACHE_VERSION = 'v2';
const CACHE_NAME = 'cryptterm-1984-' + CACHE_VERSION;

// Relative to this file, so it works under the /cryptterm-1984/ base path.
const SHELL_FILES = ['./', 'index.html', 'manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png'];

const scopeUrl = (path) => new URL(path, self.registration.scope).href;

// Finds same-origin asset URLs (hashed bundles) referenced by index.html.
function assetUrlsFromHtml(html) {
  const urls = new Set();
  const pattern = /(?:src|href)=["']([^"']+)["']/g;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    const url = new URL(match[1], self.registration.scope);
    if (url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname)) {
      urls.add(url.href);
    }
  }
  return [...urls];
}

async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);
  const urls = new Set(SHELL_FILES.map(scopeUrl));
  try {
    const response = await fetch(scopeUrl('index.html'), { cache: 'reload' });
    if (response.ok) {
      const html = await response.clone().text();
      assetUrlsFromHtml(html).forEach((url) => urls.add(url));
      await cache.put(scopeUrl('index.html'), response);
    }
  } catch {
    // Offline during install: fall through and cache what we can.
  }
  await Promise.all(
    [...urls].map(async (url) => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok) await cache.put(url, response);
      } catch {
        // A single failed asset must not abort the install.
      }
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('cryptterm-1984-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(scopeUrl('index.html'), response.clone());
    return response;
  } catch {
    return (
      (await cache.match(request)) ||
      (await cache.match(scopeUrl('index.html'))) ||
      (await cache.match(scopeUrl('./'))) ||
      new Response('Offline', { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain' } })
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(cacheFirst(request));
  }
});
