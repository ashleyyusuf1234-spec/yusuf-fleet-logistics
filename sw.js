const CACHE_NAME = 'yusuf-fleet-v2-2-offline-v1';
const APP_SHELL = [
  './index-v2-2.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './yusuf-fleet-logistics-poster.webp',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(APP_SHELL.map(async url => {
      try { await cache.add(new Request(url, { mode: url.startsWith('http') ? 'cors' : 'same-origin' })); }
      catch (err) { console.warn('Could not cache optional app resource:', url, err); }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('yusuf-fleet-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isSupabaseLibrary = url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/@supabase/supabase-js');
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        const cache = await caches.open(CACHE_NAME);
        cache.put('./index-v2-2.html', fresh.clone());
        return fresh;
      } catch (err) {
        return (await caches.match(request)) || (await caches.match('./index-v2-2.html')) || new Response('Yusuf Fleet is not cached yet. Connect to the internet once, then reopen the app.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }
  if (isSameOrigin || isSupabaseLibrary) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      const network = fetch(request).then(response => {
        if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
        return response;
      }).catch(() => null);
      if (cached) { network; return cached; }
      return (await network) || new Response('', { status: 504, statusText: 'Offline resource unavailable' });
    })());
  }
});
