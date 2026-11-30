const CACHE_NAME = 'md-preview-v3';
const CACHE_PREFIX = 'md-preview-';
const LOCAL_ASSETS = [
  './',
  './index.html',
  './default_markdown.md',
  './manifest.json',
  './assets/favicon/favicon.png',
  './scripts/clipboard/copy-rich-text.js',
  './scripts/clipboard/read-clipboard.js',
  './scripts/converters/gmail-print-to-markdown.js',
  './scripts/converters/html-to-markdown-converter.js',
  './scripts/export/smartart-pptx.js',
  './scripts/modules/editor/actions.js',
  './scripts/modules/editor/dom.js',
  './scripts/modules/editor/drag-drop.js',
  './scripts/modules/editor/paste-clean-settings.js',
  './scripts/modules/editor/paste.js',
  './scripts/modules/editor/preview-sync.js',
  './scripts/modules/editor/settings.js',
  './scripts/modules/editor/sop-settings-modal.js',
  './scripts/modules/i18n.js',
  './scripts/modules/i18n/en.js',
  './scripts/modules/i18n/zh-TW.js',
  './scripts/preview/render-preview.js',
  './scripts/preview/render-smartart.js',
  './scripts/preview/smartart-markdown.js',
  './scripts/script.js',
  './scripts/transform/clean-paste-html.js',
  './scripts/transform/filter-markdown.js',
  './scripts/ui/show-toast.js',
  './styles/code.css',
  './styles/preview-area.css',
  './styles/style.css'
];
const OPTIONAL_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.0/marked.min.js',
  'https://unpkg.com/turndown/dist/turndown.js',
  'https://unpkg.com/turndown-plugin-gfm/dist/turndown-plugin-gfm.js',
  'https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js'
];
const SCOPE = self.registration.scope;
const LOCAL_URLS = new Set(LOCAL_ASSETS.map(path => new URL(path, SCOPE).href));
const OPTIONAL_URLS = new Set(OPTIONAL_ASSETS);

async function cacheOptionalAsset(cache, url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(url, { cache: 'reload', signal: controller.signal });
    if (response.ok) await cache.put(url, response);
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Only the local app shell is required for a successful installation.
    // Reload bypasses stale HTTP caches when building the new snapshot.
    await cache.addAll([...LOCAL_URLS].map(url => new Request(url, { cache: 'reload' })));
    await Promise.allSettled(OPTIONAL_ASSETS.map(url => cacheOptionalAsset(cache, url)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function cachedOrNetwork(request, key = request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(key);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') {
    // A quota error must not prevent the browser from using a valid response.
    try { await cache.put(key, response.clone()); } catch (error) {
      console.warn('Optional runtime cache write failed:', error);
    }
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Keep the app shell and its scripts on the same version. Query strings
  // on the app's start URL do not create extra cached copies of index.html.
  if (request.mode === 'navigate' &&
      (url.origin + url.pathname === SCOPE ||
       url.origin + url.pathname === new URL('index.html', SCOPE).href)) {
    event.respondWith(cachedOrNetwork(request, new URL('index.html', SCOPE).href));
  } else if (LOCAL_URLS.has(url.href) || OPTIONAL_URLS.has(url.href) ||
      (['https://fonts.googleapis.com', 'https://fonts.gstatic.com'].includes(url.origin) &&
       ['style', 'font'].includes(request.destination))) {
    event.respondWith(cachedOrNetwork(request));
  }
});
