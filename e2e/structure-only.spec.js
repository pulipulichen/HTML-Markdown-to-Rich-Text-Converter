const { test, expect } = require('@playwright/test');

test('structure-only copies structure with full-width black table borders', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  const markdown = [
    '# First **heading**',
    '',
    '## Second heading',
    '',
    'Paragraph with **bold**, *italic*, ~~struck~~ and [a **link**](https://example.com/).',
    '',
    '<s>old</s> <strike>legacy</strike>',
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
    '<table style="color:red" width="80%"><tr><td colspan="2" style="background:blue;font-weight:700"><span style="font-size:30px;color:red;font-style:italic;text-decoration:line-through">Merged</span></td></tr></table>'
  ].join('\n');
  await input.fill(markdown);
  await page.locator('#rich-text-format').selectOption('structure-only');

  await expect(page.locator('#structure-only-hint')).toBeVisible();
  await expect(page.locator('#preview-area > h1')).toHaveText('First heading');
  await expect(page.locator('#preview-area > h2')).toHaveText('Second heading');
  await expect(input).toHaveValue(markdown);
  await expect(page.locator('#top-heading-level')).toBeDisabled();
  await expect(page.locator('#remove-heading-bold')).toBeDisabled();
  await expect(page.locator('#preview-area h1 strong')).toHaveText('heading');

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
      headingBold: doc.querySelector('h1 strong')?.textContent,
      paragraphBold: doc.querySelector('p strong')?.textContent,
      paragraphItalic: doc.querySelector('p em')?.textContent,
      strike: [doc.querySelector('del')?.textContent, doc.querySelector('del')?.style.textDecorationLine],
      legacyStrikes: [...doc.querySelectorAll('s, strike')].map(node => node.textContent),
      linkBold: doc.querySelector('a strong')?.textContent,
      mergedBold: doc.querySelector('td[colspan="2"]')?.style.fontWeight,
      mergedEmphasis: [doc.querySelector('td[colspan="2"] span')?.style.fontStyle,
        doc.querySelector('td[colspan="2"] span')?.style.textDecorationLine],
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
      presentationAttributes: [...doc.querySelectorAll('[class], [width], [height], [align], [bgcolor]')]
        .filter(node => !node.matches('table[width]')).length,
      unwantedStyles: [...doc.querySelectorAll('[style]')].filter(node =>
        node.style.fontSize || node.style.color || node.style.backgroundColor || node.style.textAlign).length,
      bodyText: doc.body.textContent
    };
  });
  expect(result.headings).toEqual([['H1', 'First heading'], ['H2', 'Second heading']]);
  expect(result.link).toBe('https://example.com/');
  expect(result.image).toEqual(['https://example.com/image.png', 'An image']);
  expect(result.listItems).toEqual(['First item', 'Second item']);
  expect(result.tableRows).toEqual([2, 1]);
  expect(result.mergedCell).toBe('Merged');
  expect(result.headingBold).toBe('heading');
  expect(result.paragraphBold).toBe('bold');
  expect(result.paragraphItalic).toBe('italic');
  expect(result.strike).toEqual(['struck', 'line-through']);
  expect(result.legacyStrikes).toEqual(['old', 'legacy']);
  expect(result.linkBold).toBe('link');
  expect(result.mergedBold).toBe('bold');
  expect(result.mergedEmphasis).toEqual(['italic', 'line-through']);
  expect(result.tableDefaults).toEqual(Array(2).fill({
    width: '100%', widthAttribute: '100%', collapse: 'collapse', border: '1px solid rgb(0, 0, 0)'
  }));
  expect(result.cellBorders).toEqual(Array(5).fill('1px solid rgb(0, 0, 0)'));
  expect(result.tableSourceStyles).toBe(0);
  expect(result.presentationAttributes).toBe(0);
  expect(result.unwantedStyles).toBe(0);
  expect(result.bodyText).toContain('Paragraph with bold, italic, struck and a link.');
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
  await expect(page.locator('#remove-heading-bold')).toBeEnabled();
  await expect(page.locator('#preview-area h2')).toHaveText('Heading');
  const html = await page.evaluate(() => buildRichTextClipboardHtml(document.getElementById('preview-area')));
  expect(html).toMatch(/mso-pagination:\s*widow-orphan lines keep-with-next/);
});
