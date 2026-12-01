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

test('diagram defaults update live, reset, and yield to directive options', async ({ page }) => {
  await page.goto('/');
  await page.locator('#output-slide').click();
  await page.locator('#rich-text-format').selectOption('slide-4-3');
  const input = page.locator('#markdown-input');
  await input.fill('::: smartart\n- 甲\n- 乙\n:::');
  const image = page.locator('.smartart-image');
  // Sample a solid fill away from the label so late web-font loads cannot change the assertion.
  const cardFill = () => image.evaluate(async preview => {
    await preview.decode();
    const canvas = document.createElement('canvas');
    canvas.width = preview.naturalWidth;
    canvas.height = preview.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(preview, 0, 0);
    return Array.from(context.getImageData(Math.floor(canvas.width / 6), Math.floor(canvas.height / 9), 1, 1).data);
  });
  const blue = [207, 226, 243, 255];
  const green = [217, 234, 211, 255];
  await expect.poll(cardFill).toEqual(blue);
  await page.locator('#sop-settings-btn').click();
  await expect(page.locator('#sop-settings-modal #rich-text-format')).toHaveValue('slide-4-3');
  await page.locator('#smartart-color').selectOption('green');
  await expect.poll(cardFill).toEqual(green);
  await input.fill('::: smartart {"color":"blue"}\n- 甲\n- 乙\n:::');
  await expect.poll(cardFill).toEqual(blue);
  await input.fill('::: smartart\n- 甲\n- 乙\n:::');
  await expect.poll(cardFill).toEqual(green);
  await page.locator('#smartart-reset').click();
  await expect.poll(cardFill).toEqual(blue);
  await expect(page.locator('#smartart-color')).toHaveValue('blue');
  await page.locator('#sop-settings-close-btn').click();
  await expect(page.locator('.editor-toolbar #rich-text-format')).toHaveValue('slide-4-3');
  await expect(page.locator('.editor-toolbar #download-smartart-btn')).toBeVisible();
  await expect(page.locator('#copy-btn')).toBeHidden();
});

test('diagram settings, demo picker and download fit a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await page.locator('#markdown-input').fill('::: smartart\n- A\n- B\n:::');
  const button = page.locator('#download-smartart-btn');
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  await page.locator('#sop-settings-btn').click();
  await page.locator('#output-slide').click();
  await page.locator('#rich-text-format').selectOption('slide-4-3');
  await expect(page.locator('#smartart-width')).toBeVisible();
  await page.locator('#sop-settings-close-btn').click();
  await page.locator('#load-default-markdown-btn').click();
  await expect(page.locator('#demo-search')).toBeFocused();
  const results = page.locator('#demo-results');
  await expect(results).toBeVisible();
  expect(await results.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
});
