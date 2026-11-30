// Keep the installable web app, but never intercept requests or cache assets.
// Existing installations need this worker at the original URL to migrate.
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('md-preview-'))
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
