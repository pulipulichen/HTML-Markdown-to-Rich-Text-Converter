import { test, expect } from '@playwright/test';

const TABLE_MARKDOWN = [
  '| Name | Value |',
  '| --- | --- |',
  '| Alpha | 1 |',
  '| Beta | 2 |'
].join('\n');

test('applies selected table style to preview table', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('#markdown-input');
  const previewTable = page.locator('#preview-area table').first();

  await input.fill(TABLE_MARKDOWN);
  await expect(previewTable).toHaveAttribute('bordercolor', '#D9D9D9');

  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await page.locator('#appearance-palette').selectOption('blue');
  await page.locator('#sop-settings-close-btn').click();

  await expect(previewTable).toHaveAttribute('bordercolor', '#9FC5E8');
  await expect(previewTable).toHaveAttribute('cellpadding', '0');
  await expect(previewTable.locator('td, th').first()).toHaveCSS('padding', '2px 6px');
  await expect(previewTable.locator('tr').nth(0)).toHaveAttribute('bgcolor', '#073763');
  await expect(previewTable.locator('tr').nth(2)).toHaveAttribute('bgcolor', '#CFE2F3');
});

test('persists selected table style after reload', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('#markdown-input');
  const previewTable = page.locator('#preview-area table').first();

  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await page.locator('#appearance-palette').selectOption('yellow');
  await page.locator('#sop-settings-close-btn').click();

  await expect
    .poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('render_appearance')).palette))
    .toBe('yellow');

  await page.reload();
  await input.fill(TABLE_MARKDOWN);

  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await expect(page.locator('#appearance-palette')).toHaveValue('yellow');
  await page.locator('#sop-settings-close-btn').click();

  await expect(previewTable).toHaveAttribute('bordercolor', '#FFE599');
  await expect(previewTable.locator('tr').nth(0)).toHaveAttribute('bgcolor', '#7F6000');
});
