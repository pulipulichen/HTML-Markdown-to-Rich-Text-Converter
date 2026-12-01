// null keeps the original default_markdown.md loading behavior.
const list = "1. 知識獲取篇\n2. 文獻探索篇\n3. 語意分析篇\n4. 學術倫理篇";
const DRAWIO_DEMO = '```drawio\n<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="Research" vertex="1" parent="1"><mxGeometry x="0" y="0" width="120" height="50" as="geometry"/></mxCell><mxCell id="b" value="Publish" vertex="1" parent="1" style="rounded=1;fillColor=#d9ead3"><mxGeometry x="180" y="0" width="120" height="50" as="geometry"/></mxCell><mxCell id="e" edge="1" source="a" target="b" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel>\n```';

export const MARKDOWN_DEMOS = [
    { id: "markdown", category: "general", keywords: "general markdown headings lists table", content: null },
    { id: "smartArtBasic", category: "smartart", keywords: "basic numbered list", content: "::: smartart\n" + list },
    { id: "smartArtColor", category: "smartart", keywords: "color palette gradient", content: '::: smartart {"color": "green"}\n' + list + '\n:::\n\n::: smartart {"color": {"palette": "purple", "reverse": true}}\n' + list },
    { id: "smartArtWidth", category: "smartart", keywords: "relative width", content: '::: smartart {"width": 0.6}\n' + list },
    { id: "smartArtCombined", category: "smartart", keywords: "color width", content: '::: smartart {"color": "green", "width": 0.6}\n' + list },
    { id: "smartArtAspect", category: "smartart", keywords: "4:3 aspect ratio percentage", content: '# 迎戰 AI 時代\n\n::: layout 目錄\n::: smartart {"color":"blue","aspectRatio":"4:3","width":"90%","height":"70%"}\n' + list },
    { id: "smartArtHeight", category: "smartart", keywords: "16:9 height", content: '::: smartart {"aspectRatio":"16:9","width":0.8,"height":0.5}\n' + list },
    { id: "mermaidFlowchart", category: "mermaid", keywords: "flowchart research branching", content: '::: mermaid {"color":"green","width":"90%"}\n```mermaid\nflowchart TD\n A[提出研究問題] --> B[蒐集文獻]\n B --> C{資料足夠？}\n C -->|是| D(分析資料)\n C -->|否| B\n```\n:::' },
    { id: "smartArtNested", category: "smartart", keywords: "nested list arrows", content: '::: smartart:column {"color":"blue","layout":{"arrow":true}}\n- 知識獲取\n  - 語意搜尋\n  - 問答與摘要\n- 文獻探索\n  - 引用追蹤\n:::' },
    { id: "smartArtColumn", category: "smartart", keywords: "column layout", content: '::: smartart:column {"color": "orange", "width": 0.8}\n1. 計畫\n2. 執行\n3. 檢核' },
    { id: "process", category: "smartart", keywords: "linear steps chevron", content: "::: smartart:process\n- Collect\n- Review\n- Publish\n:::" },
    { id: "matrix", category: "smartart", keywords: "SWOT grid quadrants", content: "::: smartart:matrix\n- Strengths\n- Weaknesses\n- Opportunities\n- Threats\n:::" },
    { id: "comparison", category: "smartart", keywords: "columns alternatives", content: "::: smartart:comparison\n- Manual\n  - Search\n- AI\n  - Summarize\n:::" },
    { id: "timeline", category: "smartart", keywords: "milestones events", content: "::: smartart:timeline\n- January\n  - Research\n- March\n  - Publish\n:::" },
    { id: "pyramid", category: "smartart", keywords: "levels layers", content: "::: smartart:pyramid\n- Wisdom\n- Knowledge\n- Data\n:::" },
    { id: "funnel", category: "smartart", keywords: "stages filter", content: "::: smartart:funnel\n- Collect\n- Screen\n- Include\n:::" },
    { id: "sharedAppearance", category: "smartart", keywords: "color progression appearance 色階 色盤", content:
        '| Stage | Result |\n| --- | --- |\n| Collect | All sources |\n| Screen | Relevant sources |\n| Include | Final selection |\n\n' +
        '::: smartart:funnel\n- Collect\n- Screen\n- Include\n:::\n\n' +
        '::: smartart:funnel {"color":"yellow","width":"75%","colorProgression":"dark-to-light"}\n- Collect\n- Screen\n- Include\n:::' },
    { id: "cycle", category: "smartart", keywords: "PDCA loop", content: "::: smartart:cycle\n- Plan\n- Do\n- Check\n- Act\n:::" },
    { id: "radial", category: "smartart", keywords: "hub concept", content: "::: smartart:radial\n- Research\n  - Search\n  - Analyze\n  - Verify\n:::" },
    { id: "hierarchy", category: "smartart", keywords: "tree organization", content: "::: smartart:hierarchy\n- Research\n  - Methods\n    - Interviews\n    - Survey\n  - Results\n:::" },
    { id: "venn", category: "smartart", keywords: "sets intersection", content: "::: smartart:venn {\"intersection\":\"Collaboration\"}\n- People\n- AI\n:::" },
    { id: "stepped", category: "smartart", keywords: "row column direction", content: "::: smartart:column {\"layout\":{\"direction\":\"73\",\"arrow\":true}}\n- First\n- Second\n- Third\n:::" },
    { id: "pictures", category: "smartart", keywords: "images contain crop", content: "::: smartart:column {\"imageFit\":\"contain\"}\n- Research notes ![Illustration](assets/favicon/favicon.png)\n  - Review\n:::" },
    { id: "drawio", category: "drawio", keywords: "drawio diagrams.net XML mxGraphModel", content: DRAWIO_DEMO },
];
