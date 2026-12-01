const {test,expect}=require('@playwright/test');
test('Mermaid mixed with SmartArt and safe error',async({page})=>{
 await page.goto('/');
 const input=page.locator('#markdown-input');
 await input.fill('```mermaid\nflowchart TD\n A[問題] --> B{足夠？}\n B -->|否| A\n B -->|是| C(完成)\n```\n\n::: smartart\n- 甲\n- 乙\n:::');
 await expect(page.locator('.smartart-image')).toHaveCount(2);
 await input.fill('```mermaid\nsequenceDiagram\n A->>B: hello\n```');
 await expect(page.locator('figure[data-smartart]')).toContainText('Expected flowchart');
 await expect(page.locator('#download-smartart-btn')).toBeHidden();
});
test('flowchart native geometry and cycles',async({page})=>{
 await page.goto('/');
 const r=await page.evaluate(async()=>{
   const {layoutMermaid}=await new Function('url', 'return import(url)')(new URL('./scripts/preview/mermaid-flowchart.js',document.baseURI).href);
   const ctx=document.createElement('canvas').getContext('2d');
   const m=layoutMermaid(ctx,'flowchart LR\n A[甲] --> B{乙}\n B -->|返回| A\n B --> C(丙)',{},'4:3');
   return {kinds:m.graph.nodes.map(n=>n.kind),edges:m.graph.edges.length,ratio:m.aspectRatio,lines:m.shapes.filter(s=>s.kind==='line').length};
 });
 expect(r.kinds).toEqual(['rect','diamond','roundRect']);expect(r.edges).toBe(3);expect(r.ratio).toBe('4:3');expect(r.lines).toBeGreaterThan(3);
});

test('PPTX contains native editable nodes and arrow segments on the Google Slides canvas',async({page})=>{
 await page.goto('/');
 const r=await page.evaluate(async()=>{
   const {layoutMermaid}=await new Function('url', 'return import(url)')(new URL('./scripts/preview/mermaid-flowchart.js',document.baseURI).href);
   const {createSmartArtPptxBlob}=await new Function('url', 'return import(url)')(new URL('./scripts/export/smartart-pptx.js',document.baseURI).href);
   const ctx=document.createElement('canvas').getContext('2d');
   const model=layoutMermaid(ctx,'flowchart TD\n A[甲] --> B{乙}\n B -->|否| A\n B -->|是| C(丙)',{},'4:3');
   const blob=await createSmartArtPptxBlob([model]);
   const archive=await window.JSZip.loadAsync(await blob.arrayBuffer());
   const parse=async path=>new DOMParser().parseFromString(await archive.file(path).async('string'),'application/xml');
   const p=await parse('ppt/presentation.xml'),size=p.getElementsByTagName('p:sldSz')[0];
   const s=await parse('ppt/slides/slide1.xml'),group=s.getElementsByTagName('p:grpSp')[0];
   return {width:size.getAttribute('cx'),height:size.getAttribute('cy'),type:size.getAttribute('type'),pictures:group.getElementsByTagName('p:pic').length,
   shapes:Array.from(group.getElementsByTagName('a:prstGeom'),n=>n.getAttribute('prst')),labels:Array.from(group.getElementsByTagName('a:t'),n=>n.textContent),arrows:group.getElementsByTagName('a:tailEnd').length};
 });
 expect(r.width).toBe('9144000');expect(r.height).toBe('6858000');expect(r.type).toBe('screen4x3');
 expect(r.pictures).toBe(0);expect(r.shapes).toContain('diamond');expect(r.shapes).toContain('roundRect');expect(r.shapes).toContain('line');
 expect(r.labels).toEqual(expect.arrayContaining(['甲','乙','丙','是','否']));expect(r.arrows).toBeGreaterThan(0);
});
test('nested SmartArt preserves title/body and native arrows',async({page})=>{
 await page.goto('/');
 const r=await page.evaluate(async()=>{
   const {layoutFigure}=await new Function('url', 'return import(url)')(new URL('./scripts/preview/render-smartart.js',document.baseURI).href);
   const ctx=document.createElement('canvas').getContext('2d'),source=document.createElement('div');
   source.innerHTML='<ul><li>甲<ul><li>子項</li></ul></li><li>乙</li></ul>';
   const m=layoutFigure(ctx,source,{variant:'column',options:{layout:{arrow:true}}},'16:9');
   return {children:m.items[0].children.map(x=>x.text),lines:m.shapes.filter(x=>x.kind==='line').length,bold:m.shapes.filter(x=>x.bold).map(x=>x.lines.join(''))};
 });
 expect(r.children).toEqual(['子項']);expect(r.lines).toBe(1);expect(r.bold).toContain('甲');
});
