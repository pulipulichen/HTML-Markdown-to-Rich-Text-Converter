const CACHE_NAME = 'md-preview-v2';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './styles/style.css',
  './styles/preview-area.css',
  './scripts/script.js',
  './scripts/preview/smartart-markdown.js',
  './scripts/preview/render-smartart.js',
  './scripts/export/smartart-pptx.js',
  './manifest.json',
  './assets/favicon/favicon.png',
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.0/marked.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((name) => name.startsWith('md-preview-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request, { cacheName: CACHE_NAME }).then((response) => {
      return response || fetch(event.request);
    })
  );
});
