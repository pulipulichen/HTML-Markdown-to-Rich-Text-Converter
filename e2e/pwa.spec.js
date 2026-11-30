import { test, expect } from '@playwright/test';

test('links to manifest file for PWA support', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', 'manifest.json');
});

test('installs and migrates old caches even when external CDN requests fail', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost:8080') return route.abort();
    if (url.pathname === '/pwa-test-bootstrap') {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>PWA test</title>' });
    }
    return route.continue();
  });
  await page.goto('/pwa-test-bootstrap');
  await page.evaluate(async () => {
    await caches.open('md-preview-v1');
    await caches.open('md-preview-v2');
    await caches.open('unrelated-app');
    await navigator.serviceWorker.register('/sw.js');
  });
  await expect.poll(async () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration?.active?.state;
  }), { timeout: 20000 }).toBe('activated');
  const state = await page.evaluate(async () => {
    const names = await caches.keys();
    const cache = await caches.open('md-preview-v3');
    return {
      names,
      assets: (await cache.keys()).map(request => new URL(request.url).pathname),
    };
  });
  expect(state.names).toContain('md-preview-v3');
  expect(state.names).toContain('unrelated-app');
  expect(state.names).not.toContain('md-preview-v1');
  expect(state.names).not.toContain('md-preview-v2');
  expect(state.assets).toEqual(expect.arrayContaining([
    '/index.html', '/styles/code.css', '/scripts/modules/i18n.js',
    '/scripts/modules/editor/actions.js', '/scripts/preview/render-smartart.js',
    '/scripts/export/smartart-pptx.js'
  ]));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  const html = await page.evaluate(async () => (await fetch('/index.html')).text());
  expect(html).toContain('download-smartart-btn');
});
