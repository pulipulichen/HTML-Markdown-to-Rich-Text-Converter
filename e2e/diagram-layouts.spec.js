const { test, expect } = require('@playwright/test');

test('SmartArt layouts and pictures preview and export as editable objects', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const load = path => new Function('url', 'return import(url)')(new URL(path, document.baseURI).href);
    const { MARKDOWN_DEMOS } = await load('scripts/modules/editor/demo-markdown.js');
    const { renderSmartArtFigures } = await load('scripts/preview/render-smartart.js');
    const { createSmartArtPptxBlob } = await load('scripts/export/smartart-pptx.js');
    const ids = ['process', 'matrix', 'comparison', 'timeline', 'pyramid', 'funnel', 'cycle', 'radial',
      'hierarchy', 'venn', 'stepped', 'pictures'];
    const markdown = MARKDOWN_DEMOS.filter(demo => ids.includes(demo.id)).map(demo => demo.content).join('\n\n');
    const output = document.createElement('div');
    output.innerHTML = previewMarkdownParser.parse(filterMarkdown(markdown));
    const figures = await renderSmartArtFigures(output, { aspectRatio: '4:3', figureColor: 'green' });
    const blob = await createSmartArtPptxBlob(figures);
    const zip = await window.JSZip.loadAsync(await blob.arrayBuffer());
    const slides = await Promise.all(figures.map(async (_, i) => new DOMParser().parseFromString(
      await zip.file(`ppt/slides/slide${i + 1}.xml`).async('string'), 'application/xml')));
    const count = (i, name) => slides[i].getElementsByTagName(name).length;
    return {
      previews: output.querySelectorAll('.smartart-image').length,
      allBounded: figures.every(figure => figure.shapes.every(shape =>
        [shape.x, shape.y, shape.width, shape.height].every(Number.isFinite) &&
        shape.x >= 0 && shape.y >= 0 && shape.width >= 0 && shape.height >= 0 &&
        shape.x + shape.width <= figure.width + .001 && shape.y + shape.height <= figure.height + .001)),
      native: slides.every((_, i) => count(i, 'p:grpSp') === 1 && count(i, 'p:sp') > 0),
      process: figures[0].shapes.filter(shape => shape.kind === 'chevron').length,
      pyramid: count(4, 'a:custGeom'),
      funnel: count(5, 'a:custGeom'),
      cycle: count(6, 'a:tailEnd'),
      hierarchy: figures[8].shapes.filter(shape => shape.kind === 'line').length,
      vennOpacity: count(9, 'a:alpha'),
      staggerY: figures[10].shapes.filter(shape => shape.shadow).map(shape => shape.y),
      pictures: count(11, 'p:pic'),
      pictureAlt: slides[11].getElementsByTagName('p:pic')[0]
        ?.getElementsByTagName('p:cNvPr')[0].getAttribute('descr')
    };
  });
  expect(result.previews).toBe(12);
  expect(result.allBounded).toBe(true);
  expect(result.native).toBe(true);
  expect(result.process).toBe(3);
  expect(result.pyramid).toBe(3);
  expect(result.funnel).toBe(3);
  expect(result.cycle).toBe(4);
  expect(result.hierarchy).toBeGreaterThan(4);
  expect(result.vennOpacity).toBeGreaterThanOrEqual(2);
  expect(new Set(result.staggerY).size).toBe(3);
  expect(result.pictures).toBe(1);
  expect(result.pictureAlt).toBe('Illustration');
});

test('invalid layout size and missing image show warnings while preserving usable output', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  await input.fill('::: smartart:matrix {"rows":1,"columns":1}\n- 甲\n- 乙\n:::\n\n' +
    '::: smartart:row\n- ![Missing picture](./missing-picture.png)\n:::');
  await expect(page.locator('figure[data-smartart]').first()).toContainText('fewer cells');
  await expect(page.locator('figure[data-smartart]').last()).toContainText('Image could not be loaded');
  await expect(page.locator('.smartart-image')).toHaveCount(1);
  await expect(page.locator('#download-smartart-btn')).toBeVisible();
});
