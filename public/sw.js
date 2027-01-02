// Trade Heaven — Hardened Public-Only Service Worker (Zero Admin & Zero API Caching)
// Never caches admin panels, APIs, backups, authentication, chat, or private routes.

const TH_CACHE_VERSION = 'th-public-v39';
const TH_STATIC_PRECACHE = [
  '/site.webmanifest',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png',
  '/apple-touch-icon.png',
  '/favicon-48x48.png',
];

const TH_NEVER_CACHE_PATTERNS = [
  /^\/$/i,
  /\/index\.html$/i,
  /^\/company(?:\/|$|\?)/i,
  /^\/blog(?:\/|$|\?)/i,
  /^\/admin(?:\/|$|\?)/i,
  /^\/api(?:\/|$|\?)/i,
  /\/api\.php/i,
  /\/inquiry-engine\.php/i,
  /\/cms-engine\.php/i,
  /\/testimonials-engine\.php/i,
  /\/company-render\.php/i,
  /\/blog-render\.php/i,
  /\/seo-router\.php/i,
  /\/media-engine\.php/i,
  /\/import-engine\.php/i,
  /\/serve-upload-alias\.php/i,
  /\/sitemap\.php/i,
  /\/uploads\/supplier-assets\//i,
  /\/uploads\/cms-assets\//i,
  /\/uploads\//i,
  /\/assets\/deterministic\//i,
  /\/admin-backups\.php/i,
  /\/site_backups(?:\/|$)/i,
  /\/dashboard(?:\/|$|\?)/i,
  /\/auth(?:\/|$|\?)/i,
  /\/login(?:\/|$|\?)/i,
  /\/register(?:\/|$|\?)/i,
  /\/chat(?:\/|$|\?)/i,
  /\/negotiation/i,
  /\/trade-room/i,
  /\/escrow/i,
  /\/payment/i,
  /\/checkout/i,
  /\/my-account/i,
  /\/account(?:\/|$|\?)/i,
  /\/sw\.js$/i,
  /view=ADMIN_/i,
  /view=USER_DASHBOARD/i,
  /view=NEGOTIATION_ROOM/i,
  /view=TRADE_ROOM/i,
];

function thShouldBypassCache(request) {
  if (!request || request.method !== 'GET') return true;
  if (request.headers && request.headers.get('authorization')) return true;
  if (request.mode === 'navigate') return true;
  let url;
  try { url = new URL(request.url); } catch { return true; }
  if (url.origin !== self.location.origin) return true;
  const pathAndSearch = url.pathname + url.search;
  if (TH_NEVER_CACHE_PATTERNS.some((rx) => rx.test(pathAndSearch))) return true;
  if (/\.php(?:$|\?)/i.test(url.pathname)) return true;
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(TH_CACHE_VERSION)
      .then((cache) => cache.addAll(TH_STATIC_PRECACHE).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== TH_CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (thShouldBypassCache(request)) return;
  const url = new URL(request.url);

  if ((request.headers.get('accept') || '').includes('text/html')) {
    return;
  }

  const isSafeStatic =
    !/\.json$/i.test(url.pathname) &&
    (/\.(?:png|jpg|jpeg|webp|avif|svg|ico|woff2?|css|js|mjs)$/i.test(url.pathname) ||
      (url.pathname.startsWith('/assets/') && !/admin|backup|importer/i.test(url.pathname)));

  if (isSafeStatic) {
    const isCode = /\.(?:css|js|mjs)$/i.test(url.pathname);
    event.respondWith(
      (isCode ? Promise.resolve(undefined) : caches.match(request)).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(TH_CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        }).catch(() => caches.match(request));
      })
    );
  }
});
