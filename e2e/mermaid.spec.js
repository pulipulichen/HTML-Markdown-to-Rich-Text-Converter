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
   const {layoutMermaid}=await import(new URL('./scripts/preview/mermaid-flowchart.js',document.baseURI).href);
   const ctx=document.createElement('canvas').getContext('2d');
   const m=layoutMermaid(ctx,'flowchart LR\n A[甲] --> B{乙}\n B -->|返回| A\n B --> C(丙)',{},'4:3');
   return {kinds:m.graph.nodes.map(n=>n.kind),edges:m.graph.edges.length,ratio:m.aspectRatio,lines:m.shapes.filter(s=>s.kind==='line').length};
 });
 expect(r.kinds).toEqual(['rect','diamond','roundRect']);expect(r.edges).toBe(3);expect(r.ratio).toBe('4:3');expect(r.lines).toBeGreaterThan(3);
});
