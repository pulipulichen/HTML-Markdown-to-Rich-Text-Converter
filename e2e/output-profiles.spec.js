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
 await page.locator('#render-settings-tab-appearance').click();
 await page.locator('#appearance-width').fill('50%');
 await page.locator('#appearance-width').press('Tab');
 await page.locator('#appearance-height').fill('70%');
 await page.locator('#appearance-height').press('Tab');
 await page.locator('#sop-settings-close-btn').click();
 await page.reload();
 await page.locator('#sop-settings-btn').click();
 await page.locator('#render-settings-tab-appearance').click();
 await expect(page.locator('#appearance-width')).toHaveValue('50%');
 await expect(page.locator('#appearance-height')).toHaveValue('70%');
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
  const gray = [243, 243, 243, 255];
  const blue = [207, 226, 243, 255];
  const green = [217, 234, 211, 255];
  await expect.poll(cardFill).toEqual(gray);
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await expect(page.locator('#sop-settings-modal #rich-text-format')).toHaveValue('slide-4-3');
  await page.locator('#appearance-palette').selectOption('green');
  await expect.poll(cardFill).toEqual(green);
  await input.fill('::: smartart {"color":"blue"}\n- 甲\n- 乙\n:::');
  await expect.poll(cardFill).toEqual(blue);
  await input.fill('::: smartart\n- 甲\n- 乙\n:::');
  await expect.poll(cardFill).toEqual(green);
  await page.locator('#appearance-reset').click();
  await expect.poll(cardFill).toEqual(gray);
  await expect(page.locator('#appearance-palette')).toHaveValue('');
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
  await page.locator('#render-settings-tab-appearance').click();
  await expect(page.locator('#appearance-width')).toBeVisible();
  await page.locator('#sop-settings-close-btn').click();
  await page.locator('#load-default-markdown-btn').click();
  await expect(page.locator('#demo-search')).toBeFocused();
  const results = page.locator('#demo-results');
  await expect(results).toBeVisible();
  expect(await results.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
});


test('Doc table rows and clipboard keep natural height regardless of saved Slide height', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  const profile = page.locator('#rich-text-format');
  const table = page.locator('#preview-area table').first();
  const markdown = '| A | B |\n| --- | --- |\n| One | Two |\n| Three | Four |\n| | |';
  await input.fill(markdown);
  await page.evaluate(() => document.fonts.ready);

  const heights = () => table.evaluate(element =>
    Array.from(element.rows, row => row.getBoundingClientRect().height));
  const docProfiles = ['sop', 'plain', 'gmail-printable'];
  const baseline = {};
  for (const doc of docProfiles) {
    await profile.selectOption(doc);
    await expect(table.locator('tr')).toHaveCount(4);
    baseline[doc] = await heights();
  }

  await page.locator('#output-slide').click();
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await page.locator('#appearance-height').fill('100%');
  await page.locator('#appearance-height').press('Tab');
  await page.locator('#sop-settings-close-btn').click();

  for (const [slide, expectedHeight] of [['slide-16-9', '420'], ['slide-4-3', '600']]) {
    await profile.selectOption(slide);
    await expect(table).toHaveAttribute('height', expectedHeight);
    await expect(table.locator('tr').nth(1)).toHaveAttribute('height', /\d+/);
    await page.locator('#output-doc').click();

    for (const doc of docProfiles) {
      await profile.selectOption(doc);
      await expect(table).not.toHaveAttribute('data-slide-table', /.+/);
      await expect(table.locator('tr')).toHaveCount(4);
      await expect.poll(() => heights()).toEqual(baseline[doc]);
      const hasFixedHeight = await page.evaluate(() => {
        const preview = document.getElementById('preview-area');
        const clipboard = new DOMParser().parseFromString(buildRichTextClipboardHtml(preview), 'text/html');
        return [preview, clipboard].some(root =>
          Array.from(root.querySelectorAll('table, tr, th, td')).some(node =>
            node.hasAttribute('height') || node.style.height !== ''));
      });
      expect(hasFixedHeight).toBe(false);
    }

    await page.locator('#output-slide').click();
    await expect(profile).toHaveValue(slide);
    await expect(table).toHaveAttribute('height', expectedHeight);
  }
  await page.locator('#output-doc').click();
  await page.reload();
  await expect(table).not.toHaveAttribute('height', /.+/);
  await expect(table.locator('tr')).toHaveCount(4);
  await expect(input).toHaveValue(markdown);
  await page.locator('#output-slide').click();
  await expect(table).toHaveAttribute('height', '600');
});
