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
  expect(download.suggestedFilename()).toMatch(/^\d{4}-\d{4}-知識獲取篇,文獻探索篇,語意分析篇,學術\.\.\.\.pptx$/);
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

test('safe options, actual palette and centered width shared by the export model', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { layoutFigure } = await import('./scripts/preview/render-smartart.js');
    const { getCardColors } = await import('./scripts/preview/smartart-palettes.js');
    const source = document.createElement('div');
    source.innerHTML = '<ol><li>甲</li><li>乙</li><li>丙</li><li>丁</li></ol>';
    const ctx = document.createElement('canvas').getContext('2d');
    const config = parseSmartArtOptions("{color:'green', width:0.6,}");
    const full = layoutFigure(ctx, source, {options:{color:'green'}});
    const narrow = layoutFigure(ctx, source, {options:config});
    const column = layoutFigure(ctx, source, {variant:'column', options:{width:1,layout:{width:0.6}}});
    const malicious = parseSmartArtOptions('{width: (window.hacked = true)}');
    return {
      ratio: narrow.shapes[0].width/full.shapes[0].width,
      center: (narrow.shapes[0].x + narrow.shapes.at(-2).x + narrow.shapes[0].width)/2,
      canvas: narrow.width,
      first: narrow.shapes[0].stroke,
      last: narrow.shapes.at(-2).stroke,
      columnX: column.shapes[0].x,
      reversed: getCardColors({palette:'green',reverse:true},0,4,false).stroke,
      invalid: Object.keys(malicious).length,
      hacked: Boolean(window.hacked)
    };
  });
  expect(result.ratio).toBeCloseTo(0.6);
  expect(result.center).toBeCloseTo(270);
  expect(result.canvas).toBe(540);
  expect(result.first).toBe('b6d7a8');
  expect(result.last).toBe('274e13');
  expect(result.columnX).toBeCloseTo(116.4);
  expect(result.reversed).toBe('274e13');
  expect(result.invalid).toBe(0);
  expect(result.hacked).toBe(false);
});

test('filename uses local time, safe labels and Unicode code points', async ({ page }) => {
  await page.goto('/');
  const names = await page.evaluate(async () => {
    const { smartArtFilename } = await import('./scripts/export/smartart-pptx.js');
    const date = new Date(2026,11,1,7,42);
    return [
      smartArtFilename([{labels:['甲/乙','丙\n丁']},{labels:['戊']}],date),
      smartArtFilename([{labels:['😀'.repeat(21)]}],date),
      smartArtFilename([{labels:['?']}],date)
    ];
  });
  expect(names).toEqual(['1201-0742-甲 乙,丙 丁,戊.pptx','1201-0742-'+'😀'.repeat(20)+'....pptx','1201-0742-smartart.pptx']);
});

test('demo selection loads only after confirmation and can be repeated', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  const select = page.locator('#load-default-markdown-btn');
  await input.fill('Keep this text');
  await expect(select.locator('option')).toHaveCount(7);
  page.once('dialog', dialog => dialog.dismiss());
  await select.selectOption('smartArtCombined');
  await expect(input).toHaveValue('Keep this text');
  page.on('dialog', dialog => dialog.accept());
  await select.selectOption('smartArtCombined');
  await expect(input).toHaveValue(/"width": 0.6/);
  await expect(page.locator('.smartart-image')).toBeVisible();
  await expect(select).toHaveValue('');
  await input.fill('Changed');
  await select.selectOption('smartArtCombined');
  await expect(input).toHaveValue(/"color": "green"/);
  await select.selectOption('markdown');
  await expect(input).not.toHaveValue(/"width": 0.6/);
});

test('PNG and grouped PPTX retain the centered width and palette', async ({ page }) => {
  await page.goto('/');
  await page.locator('#markdown-input').fill([
    '::: smartart {color: "green", width: 1}',
    '1. 甲', '2. 乙', ':::', '',
    '::: smartart {color: "green", width: 0.6}',
    '1. 甲', '2. 乙', ':::'
  ].join('\n'));
  const images = page.locator('.smartart-image');
  await expect(images).toHaveCount(2);
  const pixels = await images.evaluateAll(async nodes => {
    return Promise.all(nodes.map(async image => {
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const scale = canvas.width / 540;
      const sample = (x,y) => Array.from(ctx.getImageData(Math.round(x*scale),Math.round(y*scale),1,1).data);
      return {left:sample(30,25), center:sample(250,25)};
    }));
  });
  expect(pixels[0].left[3]).toBe(255);
  expect(pixels[1].left[3]).toBe(0);
  expect(pixels[0].center).toEqual([217,234,211,255]);
  expect(pixels[1].center).toEqual([217,234,211,255]);

  const event = page.waitForEvent('download');
  await page.locator('#download-smartart-btn').click();
  const file = await readFile(await (await event).path());
  const models = await page.evaluate(async base64 => {
    const archive = await window.JSZip.loadAsync(base64,{base64:true});
    return Promise.all([1,2].map(async index => {
      const xml = new DOMParser().parseFromString(await archive.file('ppt/slides/slide'+index+'.xml').async('string'),'application/xml');
      const group = xml.getElementsByTagName('p:grpSp')[0];
      const shapes = Array.from(group.getElementsByTagName('p:sp'));
      const shape = shapes[0];
      const ext = shape.getElementsByTagName('a:ext')[0];
      const off = shape.getElementsByTagName('a:off')[0];
      return {
        width:Number(ext.getAttribute('cx')),
        x:Number(off.getAttribute('x')),
        colors:Array.from(shape.getElementsByTagName('a:srgbClr'),e=>e.getAttribute('val').toLowerCase()),
        shapes:shapes.length,
        pictures:xml.getElementsByTagName('p:pic').length
      };
    }));
  },file.toString('base64'));
  expect(models[1].width/models[0].width).toBeCloseTo(0.6,4);
  expect(models[1].x).toBeGreaterThan(models[0].x);
  for(const model of models) {
    expect(model.colors).toContain('d9ead3');
    expect(model.colors).toContain('b6d7a8');
    expect(model.shapes).toBe(4);
    expect(model.pictures).toBe(0);
  }
});
