import { test, expect } from '@playwright/test';

test('opens and closes render settings modal from available controls', async ({ page }) => {
  await page.goto('/');

  const modal = page.locator('#sop-settings-modal');
  const openButton = page.locator('#sop-settings-btn');

  await expect(modal).toHaveClass(/hidden/);

  await openButton.click();
  await expect(modal).not.toHaveClass(/hidden/);
  await expect(page.locator('#render-settings-tab-document')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#render-settings-panel-document')).toBeVisible();

  await page.locator('#sop-settings-close-icon').click();
  await expect(modal).toHaveClass(/hidden/);

  await openButton.click();
  await page.locator('#sop-settings-close-btn').click();
  await expect(modal).toHaveClass(/hidden/);

  await openButton.click();
  await modal.click({ position: { x: 10, y: 10 } });
  await expect(modal).toHaveClass(/hidden/);
});

test('toggles format-specific render settings when rich text format changes', async ({ page }) => {
  await page.goto('/');
  await page.locator('#sop-settings-btn').click();

  const richTextFormat = page.locator('#rich-text-format');
  const appearance = page.locator('#appearance-palette');
  const tableSection = page.locator('#render-settings-table-section');
  const documentSection = page.locator('#render-settings-document-section');
  const extraSection = page.locator('#render-settings-extra-section');
  const slideSection = page.locator('#render-settings-slide-section');
  const sopHint = page.locator('#sop-top-heading-hint');
  const gmailHint = page.locator('#gmail-printable-hint');
  const documentHint = page.locator('#render-settings-document-hint');
  const tableHint = page.locator('#render-settings-table-hint');

  await expect(richTextFormat).toHaveValue('sop');
  await expect(page.locator('#render-settings-panel-document')).toBeVisible();
  await expect(page.locator('#render-settings-panel-appearance')).toBeHidden();

  await page.locator('#render-settings-tab-appearance').click();
  await expect(appearance).toBeVisible();
  await expect(documentSection).not.toHaveClass(/hidden/);
  await expect(extraSection).not.toHaveClass(/hidden/);
  await expect(slideSection).toHaveClass(/hidden/);
  await expect(documentHint).toHaveClass(/hidden/);
  await expect(sopHint).not.toHaveClass(/hidden/);
  await expect(gmailHint).toHaveClass(/hidden/);

  await richTextFormat.selectOption('plain');

  await expect(appearance).toBeVisible();
  await page.locator('#render-settings-tab-table').click();
  await expect(tableSection).toBeHidden();
  await expect(tableHint).toBeVisible();
  await page.locator('#render-settings-tab-appearance').click();
  await expect(documentSection).not.toHaveClass(/hidden/);
  await expect(extraSection).not.toHaveClass(/hidden/);
  await expect(slideSection).toHaveClass(/hidden/);
  await expect(sopHint).toHaveClass(/hidden/);
  await expect(gmailHint).toHaveClass(/hidden/);

  await richTextFormat.selectOption('slide-16-9');
  await page.locator('#render-settings-tab-table').click();
  await expect(tableSection).toBeVisible();
  await expect(tableHint).toHaveClass(/hidden/);

  await page.locator('#render-settings-tab-appearance').click();
  await expect(appearance).toBeVisible();
  await expect(documentHint).not.toHaveClass(/hidden/);

  await page.locator('#render-settings-tab-typography').click();
  await expect(documentSection).toHaveClass(/hidden/);
  await expect(extraSection).toHaveClass(/hidden/);
  await expect(slideSection).not.toHaveClass(/hidden/);
  await expect(sopHint).toHaveClass(/hidden/);
  await expect(gmailHint).toHaveClass(/hidden/);
  await expect(page.locator('#preview-font')).toBeVisible();

  await richTextFormat.selectOption('gmail-printable');

  await expect(page.locator('#render-settings-panel-typography')).toBeVisible();
  await expect(documentSection).not.toHaveClass(/hidden/);
  await expect(extraSection).not.toHaveClass(/hidden/);
  await expect(slideSection).toHaveClass(/hidden/);
  await expect(documentHint).toHaveClass(/hidden/);
  await expect(sopHint).toHaveClass(/hidden/);
  await expect(gmailHint).not.toHaveClass(/hidden/);

  await richTextFormat.selectOption('sop');

  await expect(documentSection).not.toHaveClass(/hidden/);
  await expect(extraSection).not.toHaveClass(/hidden/);
  await expect(slideSection).toHaveClass(/hidden/);
  await expect(sopHint).not.toHaveClass(/hidden/);
  await expect(gmailHint).toHaveClass(/hidden/);
});

test('keeps rich text format selection after reload', async ({ page }) => {
  await page.goto('/');

  await page.locator('#sop-settings-btn').click();
  await page.locator('#rich-text-format').selectOption('plain');
  await page.locator('#sop-settings-close-btn').click();

  await page.reload();
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();

  await expect(page.locator('#rich-text-format')).toHaveValue('plain');
  await expect(page.locator('#appearance-palette')).toBeVisible();
  await expect(page.locator('#sop-top-heading-hint')).toHaveClass(/hidden/);
});

test('converts code block to table only when checkbox is enabled', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('#markdown-input');
  const preview = page.locator('#preview-area');
  const codeBlockMarkdown = '```js\nconst x = 1;\n```';

  await page.locator('#sop-settings-btn').click();
  const codeBlockToTable = page.locator('#code-block-to-table');
  await expect(codeBlockToTable).not.toBeChecked();
  await page.locator('#sop-settings-close-btn').click();

  await input.fill(codeBlockMarkdown);
  await expect(preview.locator('pre')).toHaveCount(1);
  await expect(preview.locator('table[data-code-block-table="true"]')).toHaveCount(0);

  await page.locator('#sop-settings-btn').click();
  await codeBlockToTable.check();
  await page.locator('#sop-settings-close-btn').click();

  await input.fill(codeBlockMarkdown);
  await expect(preview.locator('pre')).toHaveCount(0);
  await expect(preview.locator('table[data-code-block-table="true"]')).toHaveCount(1);

  await page.locator('#sop-settings-btn').click();
  await codeBlockToTable.uncheck();
  await page.locator('#sop-settings-close-btn').click();
  await expect(preview.locator('pre')).toHaveCount(1);
  await expect(preview.locator('table[data-code-block-table="true"]')).toHaveCount(0);
});

test('keeps a manually selected code block conversion setting after reload', async ({ page }) => {
  await page.goto('/');

  await page.locator('#sop-settings-btn').click();
  await page.locator('#code-block-to-table').check();
  await page.locator('#sop-settings-close-btn').click();
  await page.reload();
  await page.locator('#sop-settings-btn').click();

  await expect(page.locator('#code-block-to-table')).toBeChecked();
});

test('removes bold from headings by default and keeps it when disabled', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('#markdown-input');
  const preview = page.locator('#preview-area');
  const headingMarkdown = '# **Bold Title**\n\nParagraph with **bold**.';

  await page.locator('#sop-settings-btn').click();
  const removeHeadingBold = page.locator('#remove-heading-bold');
  await expect(removeHeadingBold).toBeChecked();
  await page.locator('#sop-settings-close-btn').click();

  await input.fill(headingMarkdown);
  await expect(preview.locator('h2')).toHaveText('Bold Title');
  await expect(preview.locator('h2 strong, h2 b')).toHaveCount(0);
  await expect(preview.locator('p strong')).toHaveText('bold');

  await page.locator('#sop-settings-btn').click();
  await removeHeadingBold.uncheck();
  await page.locator('#sop-settings-close-btn').click();

  await expect(preview.locator('h2 strong')).toHaveText('Bold Title');
  await expect(preview.locator('p strong')).toHaveText('bold');
});

test('keeps remove-heading-bold selection after reload', async ({ page }) => {
  await page.goto('/');

  await page.locator('#sop-settings-btn').click();
  await page.locator('#remove-heading-bold').uncheck();
  await page.locator('#sop-settings-close-btn').click();

  await page.reload();
  await page.locator('#sop-settings-btn').click();

  await expect(page.locator('#remove-heading-bold')).not.toBeChecked();
});

test('applies paragraph line height from render settings', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('#markdown-input');
  const preview = page.locator('#preview-area');

  await input.fill('# Title\n\nHello paragraph.\n\n- List item');
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-typography').click();

  const lineHeightSelect = page.locator('#paragraph-line-height');
  await expect(lineHeightSelect).toHaveValue('1.5');

  await lineHeightSelect.selectOption('1.15');
  await page.locator('#sop-settings-close-btn').click();

  await expect(preview).toHaveAttribute('style', /--preview-line-height:\s*1\.15/);
  await expect(preview.locator('p').first()).toHaveAttribute('style', /line-height:\s*1\.15/);
  await expect(preview.locator('li').first()).toHaveAttribute('style', /line-height:\s*1\.15/);

  const cssVar = await preview.evaluate(el => getComputedStyle(el).getPropertyValue('--preview-line-height').trim());
  expect(cssVar).toBe('1.15');
});

test('keeps paragraph line height selection after reload', async ({ page }) => {
  await page.goto('/');

  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-typography').click();
  await page.locator('#paragraph-line-height').selectOption('1');
  await page.locator('#sop-settings-close-btn').click();

  await page.reload();
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-typography').click();

  await expect(page.locator('#paragraph-line-height')).toHaveValue('1');
  await expect(page.locator('#preview-area')).toHaveAttribute('style', /--preview-line-height:\s*1(?!\.)/);
});

test('applies preview font from render settings', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('#markdown-input');
  const preview = page.locator('#preview-area');

  await input.fill('| A | B |\n| --- | --- |\n| 1 | 2 |');
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-typography').click();

  const fontSelect = page.locator('#preview-font');
  await expect(fontSelect).toHaveValue('microsoft-jhenghei');
  await expect(preview).toHaveAttribute('data-preview-font', 'microsoft-jhenghei');
  await expect(preview).toHaveAttribute('style', /Microsoft JhengHei/);

  await fontSelect.selectOption('noto-sans-tc');
  await page.locator('#sop-settings-close-btn').click();

  await expect(preview).toHaveAttribute('data-preview-font', 'noto-sans-tc');
  await expect(preview).toHaveAttribute('style', /Noto Sans TC/);
  await expect(preview.locator('font').first()).toHaveAttribute('face', /Noto Sans TC/);
});

test('keeps preview font selection after reload', async ({ page }) => {
  await page.goto('/');

  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-typography').click();
  await page.locator('#preview-font').selectOption('noto-sans-tc');
  await page.locator('#sop-settings-close-btn').click();

  await expect
    .poll(async () => page.evaluate(() => localStorage.getItem('preview_font')))
    .toBe('noto-sans-tc');

  await page.reload();
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-typography').click();

  await expect(page.locator('#preview-font')).toHaveValue('noto-sans-tc');
  await expect(page.locator('#preview-area')).toHaveAttribute('data-preview-font', 'noto-sans-tc');
  await expect(page.locator('#preview-area')).toHaveAttribute('style', /Noto Sans TC/);
});

test('resets each settings category independently and keeps the selected profile', async ({ page }) => {
  await page.goto('/');
  await page.locator('#sop-settings-btn').click();

  const profile = page.locator('#rich-text-format');
  const width = page.locator('#appearance-width');
  const progression = page.locator('#smartart-progression');
  const smartArtFontSize = page.locator('#smartart-font-size');

  await page.locator('#top-heading-level').selectOption('4');
  await page.locator('#code-block-to-table').check();
  await page.locator('#render-settings-tab-appearance').click();
  await width.fill('75%');
  await page.locator('#render-settings-tab-document').click();
  await page.locator('#document-reset').click();
  await expect(page.locator('#top-heading-level')).toHaveValue('2');
  await expect(page.locator('#code-block-to-table')).not.toBeChecked();
  await expect(page.locator('#blank-line-after-tables')).toBeChecked();
  await expect(page.locator('#remove-heading-bold')).toBeChecked();
  await expect(profile).toHaveValue('sop');
  await page.locator('#render-settings-tab-appearance').click();
  await expect(width).toHaveValue('75%');

  await page.locator('#render-settings-tab-smartart').click();
  await progression.selectOption('uniform');
  await smartArtFontSize.selectOption('20');
  await page.locator('#smartart-reset').click();
  await expect(progression).toHaveValue('light-to-dark');
  await expect(smartArtFontSize).toHaveValue('');
  await progression.selectOption('uniform');
  await page.locator('#render-settings-tab-appearance').click();
  await expect(width).toHaveValue('75%');
  await page.locator('#appearance-reset').click();
  await expect(width).toHaveValue('');
  await page.locator('#render-settings-tab-smartart').click();
  await expect(progression).toHaveValue('uniform');
  await page.locator('#smartart-reset').click();
  await expect(progression).toHaveValue('light-to-dark');

  await page.locator('#render-settings-tab-typography').click();
  await page.locator('#preview-font').selectOption('noto-sans-tc');
  await page.locator('#paragraph-line-height').selectOption('1');
  await page.locator('#typography-reset').click();
  await expect(page.locator('#preview-font')).toHaveValue('microsoft-jhenghei');
  await expect(page.locator('#paragraph-line-height')).toHaveValue('1.5');

  await page.locator('#output-slide').click();
  await profile.selectOption('slide-4-3');
  await page.locator('#render-settings-tab-appearance').click();
  await width.fill('50%');
  await page.locator('#render-settings-tab-typography').click();
  await page.locator('#slide-text-font-size').selectOption('24');
  await page.locator('#slide-line-height').selectOption('1.5');
  await page.locator('#typography-reset').click();
  await expect(page.locator('#slide-text-font-size')).toHaveValue('20');
  await expect(page.locator('#slide-line-height')).toHaveValue('1.15');

  await page.locator('#render-settings-tab-table').click();
  await page.locator('#slide-header-type').selectOption('row-primary');
  await page.locator('#slide-table-font-size').selectOption('24');
  await page.locator('#slide-apply-table-colors-to-text').check();
  await page.locator('#table-reset').click();
  await expect(page.locator('#slide-header-type')).toHaveValue('both-primary');
  await expect(page.locator('#slide-table-font-size')).toHaveValue('18');
  await expect(page.locator('#slide-apply-table-colors-to-text')).not.toBeChecked();
  await expect(profile).toHaveValue('slide-4-3');
  await expect(page.locator('#output-slide')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#render-settings-tab-appearance').click();
  await expect(width).toHaveValue('50%');
});

test('render settings tabs support arrow keys and fit a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/');
  await page.locator('#sop-settings-btn').click();

  const documentTab = page.locator('#render-settings-tab-document');
  const appearanceTab = page.locator('#render-settings-tab-appearance');
  await expect(documentTab).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(appearanceTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#render-settings-panel-appearance')).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.locator('#render-settings-tab-table')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Home');
  await expect(documentTab).toHaveAttribute('aria-selected', 'true');

  const overflow = await page.locator('.render-settings-modal').evaluate(element => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
});

test('applies keep-with-next styles on headings', async ({ page }) => {
  await page.goto('/');

  const input = page.locator('#markdown-input');
  const preview = page.locator('#preview-area');

  await input.fill('# Title\n\nParagraph under heading.');

  const heading = preview.locator('h2').first();
  // Chromium exposes the modern break-after computed value; page-break-after may be "".
  await expect(heading).toHaveCSS('break-after', 'avoid-page');
  await expect(heading).toHaveAttribute('style', /break-after:\s*avoid-page/);
  // mso-pagination cannot live in Chromium style attributes; mark intent for copy injection.
  await expect(heading).toHaveAttribute('data-mso-pagination', 'widow-orphan lines keep-with-next');

  const clipboardHtml = await page.evaluate(() => {
    return buildRichTextClipboardHtml(document.getElementById('preview-area'));
  });
  expect(clipboardHtml).toMatch(/page-break-after:\s*avoid/);
  expect(clipboardHtml).toMatch(/break-after:\s*avoid-page/);
  expect(clipboardHtml).toMatch(/mso-pagination:\s*widow-orphan lines keep-with-next/);
});
