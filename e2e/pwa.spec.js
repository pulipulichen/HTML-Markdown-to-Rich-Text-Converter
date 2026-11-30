import { test, expect } from '@playwright/test';

test('links to manifest file for PWA support', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', 'manifest.json');
});

test('removes legacy PWA caches and leaves network requests and editor storage alone', async ({ page, context }) => {
  let requests = 0;
  await context.route('**/pwa-test-bootstrap', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>PWA test</title>' }));
  await context.route('**/pwa-test-asset', route =>
    route.fulfill({ contentType: 'text/plain', headers: { 'Cache-Control': 'no-store' }, body: String(++requests) }));
  await page.goto('/pwa-test-bootstrap');
  await page.evaluate(async () => {
    for (const name of ['md-preview-v1', 'md-preview-v2', 'md-preview-v3', 'unrelated-app']) {
      const cache = await caches.open(name);
      await cache.put('/pwa-test-asset', new Response('stale'));
    }
    localStorage.setItem('pwa-test-editor-content', 'saved Markdown');
    await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 20000 }).toBe(true);
  const state = await page.evaluate(async () => ({
    names: await caches.keys(),
    content: localStorage.getItem('pwa-test-editor-content')
  }));
  expect(state.names).toEqual(['unrelated-app']);
  expect(state.content).toBe('saved Markdown');
  expect(await page.evaluate(async () => (await fetch('/pwa-test-asset')).text())).toBe('1');
  expect(await page.evaluate(async () => (await fetch('/pwa-test-asset')).text())).toBe('2');
  expect(await page.evaluate(() => caches.keys())).toEqual(['unrelated-app']);
});
