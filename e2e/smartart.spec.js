import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const AGENDA = [
  '# 迎戰AI時代',
  '',
  '::: layout 目錄',
  '::: smartart {"color": "blue"}',
  '',
  '1. 知識獲取篇',
  '2. 文獻探索篇',
  '3. 語意分析篇',
  '4. 學術倫理篇'
].join('\n');

test('previews the agenda and downloads editable grouped shapes', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  const downloadButton = page.locator('#download-smartart-btn');
  await expect(downloadButton).toBeHidden();

  await input.fill(['````markdown', AGENDA, '', '```', '````'].join('\n'));
  const image = page.locator('#preview-area .smartart-image');
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(page.locator('#preview-area .smartart-source li')).toHaveCount(4);
  await expect(page.locator('#preview-area pre')).toHaveCount(0);

  const clipboardHtml = await page.evaluate(() => buildRichTextClipboardHtml(document.querySelector('#preview-area')));
  expect(clipboardHtml).toContain('知識獲取篇');
  expect(clipboardHtml).not.toContain('data:image/png');

  const downloadEvent = page.waitForEvent('download');
  await downloadButton.click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe('smartart.pptx');
  const file = await readFile(await download.path());
  const slide = await page.evaluate(async base64 => {
    const archive = await window.JSZip.loadAsync(base64, { base64: true });
    const source = await archive.file('ppt/slides/slide1.xml').async('string');
    const xml = new DOMParser().parseFromString(source, 'application/xml');
    const group = xml.getElementsByTagName('p:grpSp')[0];
    return {
      labels: Array.from(group.getElementsByTagName('a:t'), node => node.textContent),
      pictures: xml.getElementsByTagName('p:pic').length,
      nativeShapes: group.getElementsByTagName('p:sp').length,
      highlighted: /val="f4cccc"/i.test(source)
    };
  }, file.toString('base64'));
  expect(slide).toEqual({
    labels: ['迎戰AI時代', '知識獲取篇', '1', '文獻探索篇', '2', '語意分析篇', '3', '學術倫理篇', '4'],
    pictures: 0,
    nativeShapes: 9,
    highlighted: true
  });
});

test('renders separate figures without consuming surrounding Markdown', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  await input.fill([
    AGENDA, ':::', '', '---', '',
    '# Steps',
    '```smartart:column {"color": "green"}',
    '- Plan',
    '- Review',
    '```',
    '',
    'More regular content.'
  ].join('\n'));

  await expect(page.locator('#preview-area .smartart-image')).toHaveCount(2);
  await expect(page.locator('#preview-area > hr')).toHaveCount(1);
  await expect(page.locator('#preview-area > p')).toHaveText('More regular content.');
  await expect(page.locator('#download-smartart-btn')).toBeVisible();

  await input.fill(['# Literal example', '', '```markdown', AGENDA, '```'].join('\n'));
  await expect(page.locator('#preview-area .smartart-image')).toHaveCount(0);
  await expect(page.locator('#preview-area')).toContainText('::: smartart');
  await expect(page.locator('#download-smartart-btn')).toBeHidden();
});
