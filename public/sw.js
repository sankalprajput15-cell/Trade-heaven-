// Trade Heaven — Hardened Public-Only Service Worker (Zero Admin & Zero API Caching)
// Never caches admin panels, APIs, backups, authentication, chat, or private routes.

const TH_CACHE_VERSION = 'th-public-v3';
const TH_STATIC_PRECACHE = [
  '/site.webmanifest',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png',
  '/apple-touch-icon.png',
  '/favicon-48x48.png',
];

const TH_NEVER_CACHE_PATTERNS = [
  /^\/admin(?:\/|$|\?)/i,
  /^\/api(?:\/|$|\?)/i,
  /\/api\.php/i,
  /\/inquiry-engine\.php/i,
  /\/cms-engine\.php/i,
  /\/testimonials-engine\.php/i,
  /\/company-render\.php/i,
  /\/uploads\/supplier-assets\//i,
  /\/uploads\/cms-assets\//i,
  /\/uploads\//i,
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
  let url;
  try { url = new URL(request.url); } catch { return true; }
  if (url.origin !== self.location.origin) return true;
  const pathAndSearch = url.pathname + url.search;
  if (TH_NEVER_CACHE_PATTERNS.some((rx) => rx.test(pathAndSearch))) return true;
  if (/\.php(?:$|\?)/i.test(url.pathname) && !/\/blog-render\.php$/i.test(url.pathname)) return true;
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

  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(request).then((cached) =>
          cached ||
          new Response(
            '<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Offline — Trade Heaven</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f8fafc;color:#0f172a;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}.card{max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;box-shadow:0 4px 16px rgba(15,23,42,.06)}h1{margin:0 0 10px;font-size:22px}p{margin:0 0 20px;color:#475569;font-size:14px;line-height:1.6}a{display:inline-block;padding:10px 18px;border-radius:10px;background:#2563eb;color:#fff;text-decoration:none;font-weight:600;font-size:14px}</style></head><body><div class="card"><h1>You are offline</h1><p>Check your internet connection and retry to access live wholesale listings and buy orders on Trade Heaven.</p><a href="/">Try Again</a></div></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )
        )
      )
    );
    return;
  }

  const isSafeStatic =
    !/\.json$/i.test(url.pathname) &&
    (/\.(?:png|jpg|jpeg|webp|svg|ico|woff2?|css)$/i.test(url.pathname) ||
      (url.pathname.startsWith('/assets/') && !/admin|backup|importer/i.test(url.pathname)));

  if (isSafeStatic) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(TH_CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        });
      })
    );
  }
});
