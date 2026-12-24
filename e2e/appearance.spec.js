import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const TABLE = '| Stage | Result |\n| --- | --- |\n| Collect | All |\n| Screen | Some |\n| Include | Final |';
const FUNNEL = '::: smartart:funnel\n- 蒐集\n- 篩選\n- Include\n:::';

async function funnelFills(image) {
  return image.evaluate(async preview => {
    await preview.decode();
    const canvas = document.createElement('canvas');
    canvas.width = preview.naturalWidth;
    canvas.height = preview.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(preview, 0, 0);
    return Array.from({ length: 3 }, (_, i) => {
      const scale = canvas.width / 540;
      const y = Math.round(14 * scale + (canvas.height - 28 * scale) * (i + .25) / 3);
      const pixel = context.getImageData(230 * scale, y, 1, 1).data;
      return Array.from(pixel.slice(0, 3), byte => byte.toString(16).padStart(2, '0')).join('');
    });
  });
}

test('shared appearance controls the table, Funnel preview and editable PPTX', async ({ page }) => {
  await page.goto('/');
  await page.locator('#markdown-input').fill(TABLE + '\n\n' + FUNNEL);
  const preview = page.locator('.smartart-image');
  const table = page.locator('#preview-area table');
  await expect.poll(() => funnelFills(preview)).toEqual(['f3f3f3', '999999', '434343']);
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await page.getByLabel('Color Palette', { exact: true }).selectOption('yellow');
  await expect(page.locator('#appearance-swatches span')).toHaveCount(6);
  await expect(table.locator('thead tr')).toHaveAttribute('bgcolor', '#7F6000');
  const colors = ['fff2cc', 'f1c232', '7f6000'];

  await page.locator('#render-settings-tab-smartart').click();
  const progression = page.getByLabel('Color Progression');
  await expect.poll(() => funnelFills(preview)).toEqual(colors);
  await progression.selectOption('dark-to-light');
  await expect.poll(() => funnelFills(preview)).toEqual([...colors].reverse());
  await progression.selectOption('uniform');
  await expect.poll(() => funnelFills(preview)).toEqual(Array(3).fill('ffd966'));
  await expect(table.locator('thead tr')).toHaveAttribute('bgcolor', '#7F6000');

  await page.locator('#render-settings-tab-appearance').click();
  await page.locator('#appearance-width').fill('0.75');
  await page.locator('#appearance-width').press('Tab');
  await expect(table).toHaveAttribute('width', '75%');
  await expect(table).toHaveAttribute('style', /width: 75%/);
  await page.locator('#output-slide').click();
  await page.locator('#render-settings-tab-table').click();
  await expect(page.getByLabel('Apply palette colors to other text')).toBeVisible();
  await expect(table).toHaveAttribute('width', '720');
  await expect(table).toHaveAttribute('height', '420');
  await page.locator('#rich-text-format').selectOption('slide-4-3');
  await page.locator('#render-settings-tab-appearance').click();
  await expect(table).toHaveAttribute('height', '600');
  await page.locator('#appearance-height').fill('75%');
  await page.locator('#appearance-height').press('Tab');
  await expect(table).toHaveAttribute('height', '450');
  await page.locator('#appearance-height').fill('auto');
  await page.locator('#appearance-height').press('Tab');
  await expect(table).not.toHaveAttribute('height', /.+/);
  await page.locator('#render-settings-tab-smartart').click();
  await progression.selectOption('light-to-dark');
  await page.getByLabel('SmartArt Font Size').selectOption('12');
  await expect.poll(() => funnelFills(preview)).toEqual(colors);
  await page.locator('#sop-settings-close-btn').click();

  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download-smartart-btn').click();
  const bytes = Array.from(await readFile(await (await downloadPromise).path()));
  const contents = await page.evaluate(async data => {
    const zip = await window.JSZip.loadAsync(new Uint8Array(data));
    const readXml = async path => new DOMParser().parseFromString(await zip.file(path).async('string'), 'application/xml');
    const slide = await readXml('ppt/slides/slide1.xml');
    const size = (await readXml('ppt/presentation.xml')).getElementsByTagName('p:sldSz')[0];
    return {
      height: size.getAttribute('cy'),
      shapeFills: Array.from(slide.getElementsByTagName('p:spPr')).flatMap(shape =>
        Array.from(shape.children).filter(child => child.tagName === 'a:solidFill').map(fill =>
          fill.firstElementChild.getAttribute('val').toLowerCase())),
      fontSizes: Array.from(slide.getElementsByTagName('a:rPr'), run => run.getAttribute('sz')).filter(Boolean),
      photos: slide.getElementsByTagName('p:pic').length
    };
  }, bytes);
  expect(contents.height).toBe('6858000');
  expect(contents.shapeFills).toEqual(colors);
  expect(contents.fontSizes).toEqual(['1200', '1200', '1200']);
  expect(contents.photos).toBe(0);
});

test('legacy settings migrate once, retain earlier values and reset in both languages', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.removeItem('render_appearance');
    localStorage.setItem('smartart_color', 'green');
    localStorage.setItem('table_style', 'yellow');
    localStorage.setItem('smartart_width', '100%');
    localStorage.setItem('slide_table_width', 'half');
    localStorage.setItem('smartart_height', '70%');
    localStorage.setItem('slide_table_height', 'auto');
  });
  await page.reload();
  await page.locator('#markdown-input').fill(TABLE + '\n\n' + FUNNEL);
  await page.locator('#language-select').selectOption('zh-TW');
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await expect(page.locator('#appearance-migration-notice')).toBeVisible();
  await expect(page.getByLabel('色盤', { exact: true })).toHaveValue('green');
  await expect(page.getByLabel('寬度', { exact: true })).toHaveValue('46.875%');
  await expect(page.getByLabel('高度', { exact: true })).toHaveValue('70%');
  await page.locator('#output-slide').click();
  await page.locator('#render-settings-tab-table').click();
  await expect(page.getByLabel('將色盤套用到其他文字')).toBeVisible();
  await page.locator('#render-settings-tab-smartart').click();
  await page.getByLabel('色階方向').selectOption('dark-to-light');
  await page.locator('#output-slide').click();
  await expect(page.locator('#preview-area table')).toHaveAttribute('width', '450');
  await page.reload();
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-smartart').click();
  await expect(page.getByLabel('色階方向').locator('option:checked')).toHaveText('由深到淺');
  await page.locator('#render-settings-tab-appearance').click();
  await page.locator('#appearance-reset').click();
  await page.reload();
  await page.locator('#sop-settings-btn').click();
  await page.locator('#render-settings-tab-appearance').click();
  await expect(page.getByLabel('色盤', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('寬度', { exact: true })).toHaveValue('');
  await page.locator('#render-settings-tab-smartart').click();
  await expect(page.getByLabel('色階方向').locator('option:checked')).toHaveText('由深到淺');
  await page.locator('#smartart-reset').click();
  await expect(page.getByLabel('色階方向').locator('option:checked')).toHaveText('由淺到深');
  expect(await page.evaluate(() => localStorage.getItem('table_style'))).toBe('yellow');
});

test('all applicable SmartArt layouts use solid ordered fills and retain semantic colors', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const { getCardColors } = await new Function('url', 'return import(url)')(
      new URL('./scripts/preview/smartart-palettes.js', document.baseURI).href);
    const { layoutFigure } = await new Function('url', 'return import(url)')(
      new URL('./scripts/preview/render-smartart.js', document.baseURI).href);
    const source = document.createElement('div');
    source.innerHTML = '<ul><li>A</li><li>B</li><li>C</li></ul>';
    const context = document.createElement('canvas').getContext('2d');
    const variants = ['row', 'column', 'process', 'cycle', 'pyramid', 'timeline', 'funnel', 'matrix', 'comparison', 'radial'];
    const fills = (variant, progression, options) => layoutFigure(context, source, { variant, options },
      '16:9', { figureColor: 'yellow', figureWidth: .75, figureHeight: .75, figureProgression: progression })
      .shapes.filter(shape => shape.fill).map(shape => shape.fill);
    const progressions = variants.map(variant => [
      fills(variant, 'light-to-dark'), fills(variant, 'dark-to-light'), fills(variant, 'uniform')
    ]);
    const explicitComparison = { colors: ['red', 'blue'] };
    const overridden = layoutFigure(context, source, {
      variant: 'funnel', options: { color: 'green', colorProgression: 'uniform', width: '50%', height: '50%' }
    }, '4:3', { figureColor: 'yellow', figureWidth: .75, figureHeight: .75 });
    const shadeSet = Array.from({ length: 128 }, (_, i) => getCardColors('yellow', i, 128));
    const luminance = hex => {
      const [r, g, b] = hex.match(/../g).map(channel => {
        const value = parseInt(channel, 16) / 255;
        return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
      });
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const readable = shadeSet.every(({ fill, textColor }) => {
      const contrast = [luminance(fill), luminance(textColor)].sort((a, b) => b - a);
      return (contrast[0] + .05) / (contrast[1] + .05) >= 4.5;
    });
    return {
      progressions,
      fixedLight: fills('comparison', 'light-to-dark', explicitComparison).slice(0, 2),
      fixedDark: fills('comparison', 'dark-to-light', explicitComparison).slice(0, 2),
      single: getCardColors('yellow', 0, 1).fill,
      longList: new Set(shadeSet.map(shade => shade.fill)).size,
      readable,
      overridden: overridden.shapes[0]
    };
  });
  for (const [light, dark, uniform] of result.progressions) {
    expect(new Set(light).size).toBe(3);
    expect(dark).toEqual([...light].reverse());
    expect(new Set(uniform).size).toBe(1);
  }
  expect(result.fixedLight).toEqual(result.fixedDark);
  expect(result.single).toBe('f1c232');
  expect(result.longList).toBeGreaterThan(100);
  expect(result.readable).toBe(true);
  expect(result.overridden.fill).toBe('93c47d');
  expect(result.overridden.width).toBeCloseTo(512 * .5 * .85);
  expect(result.overridden.height).toBeCloseTo(377 * .5 / 3);
});
