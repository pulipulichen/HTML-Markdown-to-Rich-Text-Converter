const { test, expect } = require('@playwright/test');
const { deflateRawSync } = require('node:zlib');

const model = `<mxGraphModel><root>
<mxCell id="0"/><mxCell id="1" parent="0"/>
<mxCell id="group" vertex="1" parent="1" style="group"><mxGeometry x="20" y="10" width="300" height="80" as="geometry"/></mxCell>
<mxCell id="a" value="研究" vertex="1" parent="group" style="rounded=1;fillColor=#93c47d"><mxGeometry x="0" y="0" width="90" height="50" as="geometry"/></mxCell>
<mxCell id="b" value="&lt;b&gt;發表&lt;/b&gt;&lt;img src='https://example.invalid/unsafe'&gt;" vertex="1" parent="group" style="ellipse;html=1"><mxGeometry x="180" y="0" width="90" height="50" as="geometry"/></mxCell>
<mxCell id="e" value="下一步" edge="1" source="a" target="b" parent="group">
<mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="120" y="40"/><mxPoint x="155" y="40"/></Array></mxGeometry></mxCell>
</root></mxGraphModel>`;
const compressed = deflateRawSync(Buffer.from(encodeURIComponent(model))).toString('base64');
const document = `<mxfile><diagram name="Uncompressed">${model}</diagram><diagram name="Compressed">${compressed}</diagram></mxfile>`;

test('imports compressed and uncompressed draw.io pages and exports native groups and connectors', async ({ page }) => {
  const unsafe = [];
  page.on('request', request => { if (request.url().includes('example.invalid')) unsafe.push(request.url()); });
  await page.goto('/');
  await page.locator('#markdown-input').fill('');
  await page.locator('#drawio-import').click();
  await page.locator('#drawio-file').setInputFiles({ name: 'sample.drawio', mimeType: 'text/xml', buffer: Buffer.from(document) });
  await expect(page.locator('#drawio-xml')).toHaveValue(document);
  await page.locator('#drawio-apply').click();
  await expect(page.locator('#drawio-dialog')).not.toBeVisible();
  await expect(page.locator('.smartart-image')).toHaveCount(2);
  await expect(page.locator('figure[data-smartart]')).toContainText('HTML label formatting');
  await expect(page.locator('#copy-btn')).toBeHidden();
  await expect(page.locator('#download-smartart-btn')).toBeVisible();
  expect(unsafe).toEqual([]);

  const result = await page.evaluate(async () => {
    const load = path => new Function('url', 'return import(url)')(new URL(path, document.baseURI).href);
    const { layoutDrawio } = await load('scripts/preview/drawio.js');
    const { createSmartArtPptxBlob } = await load('scripts/export/smartart-pptx.js');
    const context = window.document.createElement('canvas').getContext('2d');
    const source = JSON.parse(window.document.querySelector('figure[data-smartart]').dataset.smartart).source;
    const figures = await layoutDrawio(context, source, {}, '16:9', {});
    const blob = await createSmartArtPptxBlob(figures);
    const zip = await window.JSZip.loadAsync(await blob.arrayBuffer());
    const slide = new DOMParser().parseFromString(await zip.file('ppt/slides/slide2.xml').async('string'), 'application/xml');
    return {
      geometry: figures[0].shapes.map(shape => shape.kind),
      titles: figures.map(figure => figure.title),
      groups: slide.getElementsByTagName('p:grpSp').length,
      connections: slide.getElementsByTagName('a:stCxn').length + slide.getElementsByTagName('a:endCxn').length,
      nativeColors: Array.from(slide.getElementsByTagName('a:srgbClr'), item => item.getAttribute('val')),
      labels: Array.from(slide.getElementsByTagName('a:t'), item => item.textContent)
    };
  });
  expect(result.titles).toEqual(['Uncompressed', 'Compressed']);
  expect(result.geometry).toEqual(expect.arrayContaining(['roundRect', 'ellipse', 'line']));
  expect(result.groups).toBe(2);
  expect(result.connections).toBe(2);
  expect(result.nativeColors).toContain('93C47D');
  expect(result.labels).toEqual(expect.arrayContaining(['研究', '發表', '下一步']));
});

test('validates pasted XML and restores normal copy after changing diagram content', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('#markdown-input');
  await input.fill('Keep this paragraph.');
  await input.press('End');
  await page.locator('#drawio-import').click();
  const xml = page.locator('#drawio-xml');
  await xml.fill('<wrong>');
  await page.locator('#drawio-apply').click();
  await expect(page.locator('#drawio-status')).toContainText('Invalid');
  await expect(input).toHaveValue('Keep this paragraph.');
  await xml.fill(model);
  await page.locator('#drawio-apply').click();
  await expect(input).toHaveValue(/Keep this paragraph\.\n\n```drawio/);
  await expect(page.locator('#download-smartart-btn')).toBeVisible();
  await input.fill('Text only');
  await expect(page.locator('#copy-btn')).toBeVisible();
  await expect(page.locator('#download-smartart-btn')).toBeHidden();
});
