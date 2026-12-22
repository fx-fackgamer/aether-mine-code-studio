/* AETHER MINE CODE STUDIO V3 Service Worker
   Navigation requests are cached by their exact URL so game pages never overwrite index.html.
*/

const CACHE_NAME = 'aether-mine-code-studio-v3-v22-startup-splash-fix';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await Promise.all(CORE_ASSETS.map(async asset => {
      try {
        const response = await fetch(asset, { cache: 'reload' });

        if (response && response.ok) {
          await cache.put(asset, response);
        }
      } catch (_) {
        /* Catalog may not exist until the first Pages deploy. */
      }
    }));

    // Keep the existing Update Now behavior.
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith('aether-mine-code-studio-v3-') &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // Never cache authentication, publishing, or build-status responses.
  if (/\/(auth|publish|apk)(\/|$)/i.test(url.pathname)) return;

  if (url.searchParams.has('version_check')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;

      } catch (_) {
        return (await caches.match(request)) ||
          (url.pathname.endsWith('/aether-mine-code-studio/')
            ? (await caches.match('./index.html')) ||
              (await caches.match('./'))
            : new Response(
                'এই গেমটি আগে অনলাইনে খুলে Cache করতে হবে।',
                {
                  status: 503,
                  headers: {
                    'Content-Type': 'text/plain; charset=utf-8'
                  }
                }
              ));
      }
    })());

    return;
  }

  event.respondWith((async () => {
    const cacheName = CACHE_NAME;

    try {
      const response = await fetch(request);

      if (response && response.ok) {
        const cache = await caches.open(cacheName);
        await cache.put(request, response.clone());
      }

      return response;

    } catch (_) {
      const cached = await caches.match(request);

      return cached || new Response(
        'Offline resource unavailable. আগে গেমটি অনলাইনে চালু করুন।',
        {
          status: 503,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8'
          }
        }
      );
    }
  })());
});
