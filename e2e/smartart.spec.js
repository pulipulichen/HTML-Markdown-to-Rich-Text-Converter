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
  // Chromium can report the generic name "download" for its first blob
  // download; still require the app's actual download attribute and valid ZIP.
  const requestedName = await page.locator('a[download][href^="blob:"]').last().getAttribute('download');
  expect(requestedName).toMatch(/^\d{4}-\d{4}-知識獲取篇,文獻探索篇,語意分析篇,學術\.\.\.\.pptx$/);
  if (download.suggestedFilename() !== 'download') expect(download.suggestedFilename()).toBe(requestedName);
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
    const { layoutFigure } = await new Function('url', 'return import(url)')(new URL('./scripts/preview/render-smartart.js', document.baseURI).href);
    const { getCardColors } = await new Function('url', 'return import(url)')(new URL('./scripts/preview/smartart-palettes.js', document.baseURI).href);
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
    const { smartArtFilename } = await new Function('url', 'return import(url)')(new URL('./scripts/export/smartart-pptx.js', document.baseURI).href);
    const date = new Date(2026,11,1,7,42);
    return [
      smartArtFilename([{labels:['甲/乙','丙\n丁']},{labels:['戊']}],date),
      smartArtFilename([{labels:['😀'.repeat(21)]}],date),
      smartArtFilename([{labels:['?']}],date)
    ];
  });
  expect(names).toEqual(['1201-0742-甲 乙,丙 丁,戊.pptx','1201-0742-'+'😀'.repeat(20)+'....pptx','1201-0742-smartart.pptx']);
});

test('demo picker filters, confirms replacement and supports cancellation', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  const opener = page.locator('#load-default-markdown-btn');
  const picker = page.locator('#demo-dialog');
  const search = page.locator('#demo-search');
  await input.fill('Keep this text');
  await opener.click();
  await expect(search).toBeFocused();
  await page.locator('#demo-category').selectOption('mermaid');
  await search.fill('WiDtH');
  await expect(page.locator('#demo-status')).not.toBeEmpty();
  await page.locator('#demo-clear-search').click();
  await expect(picker.locator('[data-demo]')).toHaveCount(1);
  await search.press('Escape');
  await expect(picker).not.toBeVisible();
  await expect(input).toHaveValue('Keep this text');
  await opener.click();
  await search.fill('color width');
  const combined = picker.locator('[data-demo="smartArtCombined"]');
  page.once('dialog', dialog => dialog.dismiss());
  await combined.click();
  await expect(input).toHaveValue('Keep this text');
  await expect(picker).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await combined.click();
  await expect(input).toHaveValue(/"width": 0.6/);
  await expect(page.locator('.smartart-image')).toBeVisible();
  await expect(picker).not.toBeVisible();
  await expect(opener).toBeFocused();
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

test('slide ratios, percentage sizes and mixed aspect ratios share geometry', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { layoutFigure, resolveAspectRatio } = await new Function('url', 'return import(url)')(new URL('./scripts/preview/render-smartart.js', document.baseURI).href);
    const source = document.createElement('div');
    source.innerHTML = '<h1>標題</h1><ol><li>第一項長文字測試</li><li>第二項</li><li>第三項</li><li>第四項</li></ol>';
    const ctx = document.createElement('canvas').getContext('2d');
    const models = ['16:9','4:3'].map(aspectRatio => {
      const make = options => layoutFigure(ctx, source, {options:{aspectRatio,...options}});
      const numeric = make({width:0.9,height:0.7});
      const percent = make({width:'90%',height:'70%'});
      const smaller = make({width:'90%',height:'35%'});
      const invalid = make({width:'120%',height:'0%'});
      const defaults = make({});
      const cardSpan = model => Math.max(...model.shapes.map(s=>s.y+s.height))-model.shapes[1].y;
      return {
        ratio:numeric.width/numeric.height,
        equivalent:JSON.stringify(numeric)===JSON.stringify(percent),
        heightRatio:cardSpan(smaller)/cardSpan(numeric),
        invalid:JSON.stringify(invalid)===JSON.stringify(defaults),
        fits:numeric.shapes.every(s=>s.x>=0&&s.y>=0&&s.x+s.width<=numeric.width+0.001&&s.y+s.height<=numeric.height+0.001),
        decimal:JSON.stringify(make({width:'75.5%',height:0.7}))===JSON.stringify(make({width:0.755,height:'70%'}))
      };
    });
    return {models, mixed:resolveAspectRatio([{options:{}},{options:{aspectRatio:'4:3'}},{options:{aspectRatio:'16:9'}}])};
  });
  expect(result.mixed).toBe('4:3');
  for (const [index,model] of result.models.entries()) {
    expect(model.ratio).toBeCloseTo(index===0?16/9:4/3);
    expect(model.equivalent).toBe(true);
    expect(model.heightRatio).toBeCloseTo(0.5);
    expect(model.invalid).toBe(true);
    expect(model.fits).toBe(true);
    expect(model.decimal).toBe(true);
  }
  await page.locator('#markdown-input').fill('::: smartart {"aspectRatio":"4:3","width":"90%","height":"70%"}\n1. 甲\n2. 乙\n:::\n\n::: smartart {"aspectRatio":"16:9"}\n1. 丙\n2. 丁');
  const images = page.locator('.smartart-image');
  await expect(images).toHaveCount(2);
  const ratios = await images.evaluateAll(nodes => nodes.map(n=>n.width/n.height));
  for (const ratio of ratios) expect(ratio).toBeCloseTo(4/3, 1);
  const event = page.waitForEvent('download');
  await page.locator('#download-smartart-btn').click();
  const file = await readFile(await (await event).path());
  const dimensions = await page.evaluate(async base64 => {
    const archive = await window.JSZip.loadAsync(base64,{base64:true});
    const xml = new DOMParser().parseFromString(await archive.file('ppt/presentation.xml').async('string'),'application/xml');
    const size = xml.getElementsByTagName('p:sldSz')[0];
    return [Number(size.getAttribute('cx')),Number(size.getAttribute('cy'))];
  },file.toString('base64'));
  expect(dimensions).toEqual([9144000,6858000]);
});

test('Google Slides widescreen export matches native page size and scaled editable geometry', async ({ page }) => {
  await page.goto('/');
  await page.locator('#markdown-input').fill([
    '::: smartart {"color":"green","width":"90%","height":"90%"}',
    '1. 知識獲取篇', '2. 文獻探索篇', '3. 語意分析篇', '4. 學術倫理篇', ':::'
  ].join('\n'));
  await expect(page.locator('.smartart-image')).toHaveCount(1);
  const model = await page.evaluate(async () => {
    const { layoutFigure } = await new Function('url', 'return import(url)')(new URL('./scripts/preview/render-smartart.js', document.baseURI).href);
    const figure = document.querySelector('figure[data-smartart]');
    return layoutFigure(document.createElement('canvas').getContext('2d'),
      figure.querySelector('.smartart-source'), parseSmartArtOptions(figure.dataset.smartart));
  });
  const event = page.waitForEvent('download');
  await page.locator('#download-smartart-btn').click();
  const file = await readFile(await (await event).path());
  const result = await page.evaluate(async base64 => {
    const archive = await window.JSZip.loadAsync(base64, {base64:true});
    const parse = async path => new DOMParser().parseFromString(await archive.file(path).async('string'), 'application/xml');
    const presentation = await parse('ppt/presentation.xml');
    const size = presentation.getElementsByTagName('p:sldSz')[0];
    const slide = await parse('ppt/slides/slide1.xml');
    const group = slide.getElementsByTagName('p:grpSp')[0];
    const attrs = (node, tag, names) => names.map(name => Number(node.getElementsByTagName(tag)[0].getAttribute(name)));
    const transform = group.getElementsByTagName('a:xfrm')[0];
    return {
      pageSize: [Number(size.getAttribute('cx')), Number(size.getAttribute('cy'))],
      group: [...attrs(transform, 'a:off', ['x','y']), ...attrs(transform, 'a:ext', ['cx','cy'])],
      child: [...attrs(transform, 'a:chOff', ['x','y']), ...attrs(transform, 'a:chExt', ['cx','cy'])],
      shapes: Array.from(group.getElementsByTagName('p:sp'), shape => ({
        box: [...attrs(shape,'a:off',['x','y']), ...attrs(shape,'a:ext',['cx','cy'])],
        font: Number(shape.getElementsByTagName('a:rPr')[0].getAttribute('sz'))
      })),
      pictures: slide.getElementsByTagName('p:pic').length
    };
  }, file.toString('base64'));
  expect(result.pageSize).toEqual([9144000,5143500]);
  expect(result.pictures).toBe(0);
  expect(result.shapes).toHaveLength(8);
  expect(result.child).toEqual(result.group);
  const scale = 9144000 / model.width;
  for (const [i, shape] of model.shapes.entries()) {
    const exported = result.shapes[i];
    for (const [j, value] of [shape.x,shape.y,shape.width,shape.height].entries()) {
      expect(Math.abs(exported.box[j] - value * scale)).toBeLessThanOrEqual(2);
    }
    expect(Math.abs(exported.font - shape.fontSize * scale / 914400 * 7200)).toBeLessThanOrEqual(100);
  }
  const [x,y,w,h] = result.group;
  expect(x).toBeGreaterThanOrEqual(0);
  expect(y).toBeGreaterThanOrEqual(0);
  expect(x+w).toBeLessThanOrEqual(result.pageSize[0]);
  expect(y+h).toBeLessThanOrEqual(result.pageSize[1]);
});
