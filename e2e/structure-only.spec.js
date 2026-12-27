const { test, expect } = require('@playwright/test');

test('structure-only copies structure with full-width black table borders', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  const markdown = [
    '# First heading',
    '',
    '## Second heading',
    '',
    'Paragraph with **bold**, *italic*, ~~strikethrough~~ and [a link](https://example.com/).',
    '',
    '- First item',
    '- Second item',
    '',
    '| Header A | Header B |',
    '| --- | --- |',
    '| One | Two |',
    '',
    '![An image](https://example.com/image.png)',
    '',
    '<table style="color:red" width="80%"><tr><td colspan="2" style="background:blue"><span style="font-size:30px">Merged</span></td></tr></table>'
  ].join('\n');
  await input.fill(markdown);
  await page.locator('#rich-text-format').selectOption('structure-only');

  await expect(page.locator('#structure-only-hint')).toBeVisible();
  await expect(page.locator('#preview-area > h1')).toHaveText('First heading');
  await expect(page.locator('#preview-area > h2')).toHaveText('Second heading');
  await expect(input).toHaveValue(markdown);
  await expect(page.locator('#top-heading-level')).toBeDisabled();

  // Exercise the copy button and capture both clipboard formats without relying
  // on a system clipboard service inside the test container.
  await page.evaluate(() => {
    document.execCommand = command => {
      if (command !== 'copy') return false;
      const clipboardData = new DataTransfer();
      document.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true }));
      window.structureOnlyClipboard = {
        html: clipboardData.getData('text/html'),
        text: clipboardData.getData('text/plain')
      };
      return true;
    };
  });
  await page.locator('#copy-btn').click();
  const result = await page.evaluate(() => {
    const clipboard = window.structureOnlyClipboard;
    const doc = new DOMParser().parseFromString(clipboard.html, 'text/html');
    return {
      text: clipboard.text,
      headings: [...doc.querySelectorAll('h1, h2')].map(node => [node.tagName, node.textContent]),
      link: doc.querySelector('a')?.getAttribute('href'),
      image: [doc.querySelector('img')?.getAttribute('src'), doc.querySelector('img')?.getAttribute('alt')],
      listItems: [...doc.querySelectorAll('li')].map(node => node.textContent),
      tableRows: [...doc.querySelectorAll('table')].map(table => table.rows.length),
      mergedCell: doc.querySelector('td[colspan="2"]')?.textContent,
      tableDefaults: [...doc.querySelectorAll('table')].map(table => ({
        width: table.style.width,
        widthAttribute: table.getAttribute('width'),
        collapse: table.style.borderCollapse,
        border: table.style.border
      })),
      cellBorders: [...doc.querySelectorAll('th, td')].map(cell => cell.style.border),
      tableSourceStyles: [...doc.querySelectorAll('table, th, td')].filter(node =>
        node.style.backgroundColor || node.style.color || node.hasAttribute('bgcolor') ||
        node.hasAttribute('height') || node.hasAttribute('align')).length,
      presentationAttributes: [...doc.querySelectorAll('[style], [class], [width], [height], [align], [bgcolor]')]
        .filter(node => !node.matches('table, th, td')).length,
      semanticFormatting: {\n        bold: doc.querySelectorAll('strong, b').length,\n        italic: doc.querySelectorAll('em, i').length,\n        strikethrough: doc.querySelectorAll('del, s, strike').length\n      },\n      presentationTags: doc.querySelectorAll('u, ins, mark, span, font, small, big, sub, sup').length,
      bodyText: doc.body.textContent
    };
  });
  expect(result.headings).toEqual([['H1', 'First heading'], ['H2', 'Second heading']]);
  expect(result.link).toBe('https://example.com/');
  expect(result.image).toEqual(['https://example.com/image.png', 'An image']);
  expect(result.listItems).toEqual(['First item', 'Second item']);
  expect(result.tableRows).toEqual([2, 1]);
  expect(result.mergedCell).toBe('Merged');
  expect(result.tableDefaults).toEqual(Array(2).fill({
    width: '100%', widthAttribute: '100%', collapse: 'collapse', border: '1px solid rgb(0, 0, 0)'
  }));
  expect(result.cellBorders).toEqual(Array(5).fill('1px solid rgb(0, 0, 0)'));
  expect(result.tableSourceStyles).toBe(0);
  expect(result.presentationAttributes).toBe(0);
  expect(result.semanticFormatting).toEqual({ bold: 1, italic: 1, strikethrough: 1 });\n  expect(result.presentationTags).toBe(0);
  expect(result.bodyText).toContain('Paragraph with bold, italic, strikethrough and a link.');
  expect(result.text).toContain('First heading');
});

test('structure-only profile persists and switching profiles restores their behavior', async ({ page }) => {
  await page.goto('/');
  await page.locator('#markdown-input').fill('# Heading\n\n| A | B |\n|---|---|\n| 1 | 2 |');
  const profile = page.locator('#rich-text-format');
  await profile.selectOption('structure-only');
  await page.locator('#output-slide').click();
  await page.locator('#output-doc').click();
  await expect(profile).toHaveValue('structure-only');
  await page.reload();
  await expect(profile).toHaveValue('structure-only');
  await expect(page.locator('#preview-area h1')).toHaveText('Heading');
  await profile.selectOption('sop');
  await expect(page.locator('#structure-only-hint')).toBeHidden();
  await expect(page.locator('#top-heading-level')).toBeEnabled();
  await expect(page.locator('#preview-area h2')).toHaveText('Heading');
  const html = await page.evaluate(() => buildRichTextClipboardHtml(document.getElementById('preview-area')));
  expect(html).toMatch(/mso-pagination:\s*widow-orphan lines keep-with-next/);
});
