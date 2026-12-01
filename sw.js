const CACHE_NAME = 'toeic600-cache-v18';
const IMAGE_CACHE_NAME = 'toeic600-images-v1';

const STATIC_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './reminders.bundle.js',
  './grammar-ui.js',
  './storage.js',
  './pet.js',
  './manifest.webmanifest',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './content/vocab.json',
  './content/grammar/index.json',
  './content/grammar/topic-01.json',
  './content/grammar/topic-02.json',
  './content/grammar/topic-03.json',
  './content/grammar/topic-04.json',
  './content/grammar/topic-05.json',
  './content/grammar/topic-06.json',
  './content/grammar/topic-07.json',
  './content/grammar/topic-08.json',
  './content/grammar/topic-09.json',
  './content/grammar/topic-10.json',
  './content/grammar/topic-11.json',
  './content/grammar/topic-12.json'
];

async function precacheVocabImages() {
  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const res = await fetch('./content/vocab.json');
    if (!res.ok) return;
    const vocab = await res.json();
    const imageUrls = Array.from(
      new Set(
        vocab
          .map((item) => item && item.mnemonic && item.mnemonic.image)
          .filter(Boolean)
          .map((imgPath) => (imgPath.startsWith('./') ? imgPath : `./${imgPath}`))
      )
    );

    const BATCH_SIZE = 12;
    for (let i = 0; i < imageUrls.length; i += BATCH_SIZE) {
      const batch = imageUrls.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (url) => {
          const existing = await cache.match(url);
          if (existing) return;
          const imgRes = await fetch(url);
          if (imgRes && imgRes.ok) {
            await cache.put(url, imgRes);
          }
        })
      );
    }
  } catch (err) {
    console.warn('PWA: Background image precache skipped:', err);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch((err) => {
        console.warn('PWA: Failed to cache some static assets during install:', err);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keepCaches = new Set([CACHE_NAME, IMAGE_CACHE_NAME]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => (!keepCaches.has(key) ? caches.delete(key) : null))))
      .then(() => self.clients.claim())
      .then(() => {
        precacheVocabImages();
      })
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isVocabImage = url.pathname.includes('/assets/vocab/');
  const targetCacheName = isVocabImage ? IMAGE_CACHE_NAME : CACHE_NAME;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) {
        if (!isVocabImage) {
          fetch(event.request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                caches.open(targetCacheName).then((cache) => cache.put(event.request, networkResponse.clone()));
              }
            })
            .catch(() => {});
        }
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200) {
            return networkResponse;
          }
          const responseToCache = networkResponse.clone();
          caches.open(targetCacheName).then((cache) => cache.put(event.request, responseToCache));
          return networkResponse;
        })
        .catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
