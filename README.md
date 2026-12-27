# HTML-Markdown-to-Rich-Text-Converter

[English](./README.md) | [繁體中文](./README_zh_tw.md) | [Architecture (繁體中文)](./docs/ARCHITECTURE.md)

A real-time Markdown-to-HTML rich preview tool with rich-text paste-to-Markdown conversion, rich-text copy, and a bilingual UI for faster writing and formatting validation.

- **Live Preview**: [https://pulipulichen.github.io/HTML-Markdown-to-Rich-Text-Converter/](https://pulipulichen.github.io/HTML-Markdown-to-Rich-Text-Converter/)
- **Repository**: [https://github.com/pulipulichen/HTML-Markdown-to-Rich-Text-Converter](https://github.com/pulipulichen/HTML-Markdown-to-Rich-Text-Converter)

## Key Features

- Real-time Markdown parsing with HTML preview
- Rich-text paste to Markdown (replace / append / prepend modes)
- One-click rich-text copy from the preview panel
- Live SmartArt image previews and editable PPTX export
- Gmail Printable format: convert Gmail Print pages into archive-friendly Markdown (strips the Gmail header and signatures, then flattens message tables)
- Bilingual UI switching (English and Traditional Chinese)
- Persisted editor state in localStorage (content, paste mode, heading level)
- Adjustable top heading level (h1-h6)
- Installable PWA (standalone window; no Service Worker asset cache or guaranteed offline mode)

## Export SmartArt to Google Slides

Paste this Markdown into the editor to see the figure in the preview.

```markdown
# Agenda

::: layout 目錄
::: smartart {"color": "blue"}

1. Find information
2. Explore the literature
3. Analyze the findings
4. Review research ethics
```

Choose **Download SmartArt PPTX** at the top right. Upload the file to Google Drive and open it with Google Slides. Each SmartArt or Mermaid block and each Draw.io page has its own slide. Copy the group to another presentation or ungroup it to edit individual shapes and text.

`::: layout 目錄` includes the immediately preceding H1 in the figure and highlights the first item. Use `"highlight": 2` for the second item or `"highlight": 0` to clear the highlight. To mark the end of a block explicitly, put `:::` on its own line.

**Options:** `::: smartart {color: 'green', width: 0.6}` also accepts strict JSON and trailing commas. Width is a centered fraction of the available width (default 1); `layout.width` takes precedence, with a 24px physical minimum for very narrow shapes. Use `smartart:column` for columns.

Use `::: smartart {"aspectRatio":"4:3","width":"90%","height":"70%"}` for a 4:3 slide; the default is 16:9. Both dimensions accept fractions (0 < value <= 1) or percentages, including decimals. Width is relative to the available slide width; height is relative to the remaining slide height after margins and the title. Omitted or invalid height uses natural height, fitting within the slide; invalid width uses the configured default. Nested `layout.width` and `layout.height` take precedence. A 1px minimum height and 24px minimum width keep shapes measurable. In Doc mode, the first valid explicitly specified aspect ratio applies to all pages (16:9 by default). Slide mode follows the selected profile. The PPTX uses editable grouped shapes.

The palette uses [Google Slides shades](https://kierandixon.com/google-sheets-colors/) and the brown shades from [AppsScript-Google-Slide-Template-Lib](https://github.com/pulipulichen/AppsScript-Google-Slide-Template-Lib). The legacy aliases olive, teal, violet, pink and grey are supported. An explicit `color: {palette: 'orange', reverse: true, sequential: true, invert: false}` retains the existing shade order and fill/accent options; set `invert: true` for the original pale fill. Per-block `colorProgression` accepts `light-to-dark`, `dark-to-light`, or `uniform`. `fontSize` sets SmartArt's maximum label size in points.

**Load Demo** opens a searchable picker for general Markdown, SmartArt, Mermaid, and Draw.io examples. Download filenames use browser-local time and a summary of up to 20 Unicode code points from the exported items.

## Tech Stack

- Marked
- Turndown + turndown-plugin-gfm
- HTML5 / CSS3
- JavaScript (ES6+)
- Tailwind CSS

### Output profiles
In Doc mode, **Structure only** preserves the original Markdown heading levels, paragraphs, lists, links, tables and images. It removes source fonts, colors and table colors from the copied HTML while preserving semantic bold, italic, strikethrough and hyperlinks, as well as merged cells, link destinations and image alt text. Tables are an exception: they use 100% width and black outer and cell borders. The preview illustrates the structure; it cannot show the destination document's styles.

Paste normally into Google Docs. Docs may still add formatting to pasted headings and paragraphs: select the newly pasted content and press `Ctrl+\` (or `⌘+\` on Mac) to clear direct formatting and use the document's paragraph styles. This also removes bold/italic emphasis; table borders, column widths and image sizes may require manual adjustment. Results can vary across editors and image sources.

In **Render Settings → Appearance**, choose one palette, width and height for tables and diagrams. Try **Load Demo → Shared Appearance** to compare a table and two Funnels. Width and height accept presets (100%, 75%, 50%), custom percentages, decimal ratios and `auto`. A blank dimension uses the profile default. In Slide mode that means full-width tables (960 CSS px) with a height of 420 px for 16:9 or 600 px for 4:3. Other Doc profiles use relative table widths; Structure only always copies tables at 100% width. Doc table heights follow their content, independent of Appearance Height. Appearance Height still controls diagrams in either mode and tables in Slide mode; Auto lets Slide table content determine height. SmartArt uses full available width or automatic height by default.

**SmartArt → Color Progression** changes the order of solid fills (light to dark, dark to light or uniform) in the preview and editable PPTX. Table header and row stripe colors are independent of progression. Explicit comparison and Venn colors, agenda highlights and Draw.io source colors keep their meaning.

A valid Markdown override takes priority over Appearance, followed by the profile. For SmartArt sizes, `layout.size` or `size` sets both axes. Otherwise each axis uses `layout.width/height`, then `width/height`. Slide profiles set the page ratio (10 × 5.625 in for 16:9 and 10 × 7.5 in for 4:3). Doc mode uses the first valid explicit diagram ratio, or 16:9.

Existing preferences migrate once per browser. Custom values differing from the old SmartArt defaults take priority, followed by saved table values and then saved SmartArt defaults. The old Half Width maps to 46.875% to preserve 450 px. Earlier values remain in local storage. Reset restores profile defaults and the light-to-dark progression.

### Native flowcharts and nested lists
Fenced Mermaid blocks and optional `::: mermaid {"color":"green","width":"90%"}` wrapper support a limited flowchart grammar: TD/TB/LR/RL/BT, ASCII IDs, rectangle/rounded/ellipse/diamond nodes, --> and --- edges, |labels| and chains, one statement per line. Other syntax (including HTML, subgraphs and click directives) reports an error. Each diagram exports as native shapes and independent line segments (not attached connectors); complex routing can overlap. SmartArt supports nested title/body lists and `layout: {arrow:true}`. Mermaid and SmartArt share the same slide profile and export. Unknown SmartArt variants warn and fall back to Row.

### SmartArt layouts

- `row` / `column` use top-level items as titles and nested items as descriptions. Row directions `"73"`, `"91"`, and `"82"` step right, step left, or align. Column directions `"73"`, `"19"`, and `"46"` step down, step up, or align. Set `layout: {"direction":"73","arrow":true}` to connect the cards.
- In a row or column card, add a Markdown image on the title line or in a nested list. Images use contain by default, and `"imageFit":"cover"` crops to fill the image slot. Relative URLs, CORS-enabled HTTP(S) images, and PNG/JPEG/WebP/GIF data URLs are supported. Missing images leave the alternative text and a warning. The exported picture is independently replaceable.
- `process` arranges steps horizontally as chevrons or vertically with `"direction":"vertical"`. `matrix` defaults to 2×2 and accepts `columns`, `rows`, or `"auto":true`. `comparison` uses equal-width columns with an optional `colors` array.
- `timeline` spaces milestones evenly and accepts `"direction":"vertical"`. `pyramid` and `funnel` show conceptual stages. Funnel accepts an optional `quantities` array for labels.
- `cycle` takes 3–12 steps, optional `center`, and `"clockwise":false` for reverse order. `radial` places the first item in the center, with up to 12 surrounding child items. `hierarchy` connects nested list items in a tree and accepts `"direction":"horizontal"`. `venn` takes two set labels and an optional `intersection` label; areas are schematic.

### Draw.io

Choose **Import Draw.io** to select a `.drawio` / `.xml` file (up to 2 MB) or paste its XML. You can also write a fenced `drawio` code block, optionally wrapped with `::: drawio {"color":"blue","width":"90%","height":"80%"}` and a closing `:::`. Compressed and uncompressed pages retain their relative positions, basic shapes, text, groups, and lines. The PPTX stores editable straight connector segments, with endpoints attached where the source specifies nodes. Advanced shapes, formatting, and routes can be simplified, with a preview warning. HTML labels become text without loading their embedded resources. The importer uses browser XML and deflate APIs and runs locally.
