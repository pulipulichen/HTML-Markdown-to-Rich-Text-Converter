const { test, expect } = require('@playwright/test');
test('slide 4:3 profile changes table and diagram size without rewriting Markdown', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  const value = '| A | B |\n|---|---|\n| x | y |\n\n::: smartart {"aspectRatio":"16:9"}\n- A\n- B\n:::';
  await input.fill(value);
  await page.locator('#output-slide').click();
  await page.locator('#rich-text-format').selectOption('slide-4-3');
  await expect(page.locator('#preview-area table').first()).toHaveAttribute('height', '600');
  await expect(page.locator('.smartart-image')).toHaveAttribute('height', '405');
  await expect(input).toHaveValue(value);
  await page.locator('#output-doc').click();
  await page.locator('#output-slide').click();
  await expect(page.locator('#rich-text-format')).toHaveValue('slide-4-3');
  await page.reload();
  await expect(page.locator('#rich-text-format')).toHaveValue('slide-4-3');
});

test('diagram profile settings persist and explicit Markdown width overrides profile',async({page})=>{
 await page.goto('/');
 await page.locator('#output-slide').click();
 await page.locator('#markdown-input').fill('::: smartart\n- One\n- Two\n:::');
 await page.locator('#sop-settings-btn').click();
 await page.locator('#smartart-width').fill('50%');
 await page.locator('#smartart-width').press('Tab');
 await page.locator('#smartart-height').fill('70%');
 await page.locator('#smartart-height').press('Tab');
 await page.locator('#sop-settings-close-btn').click();
 await page.reload();
 await page.locator('#sop-settings-btn').click();
 await expect(page.locator('#smartart-width')).toHaveValue('50%');
 await expect(page.locator('#smartart-height')).toHaveValue('70%');
});
