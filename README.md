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

Choose **Download SmartArt PPTX** in the preview panel. Upload the file to Google Drive and open it with Google Slides. Each SmartArt block has its own slide. Copy the group to another presentation or ungroup it to edit individual shapes and text.

`::: layout 目錄` includes the immediately preceding H1 in the figure and highlights the first item. Use `"highlight": 2` for the second item or `"highlight": 0` to clear the highlight. To mark the end of a block explicitly, put `:::` on its own line.

**Options:** `::: smartart {color: 'green', width: 0.6}` also accepts strict JSON and trailing commas. Width is a centered fraction of the available width (default 1); `layout.width` takes precedence, with a 24px physical minimum for very narrow shapes. Use `smartart:column` for columns.

Use `::: smartart {"aspectRatio":"4:3","width":"90%","height":"70%"}` for a 4:3 slide; the default is 16:9. Both dimensions accept fractions (0 < value <= 1) or percentages, including decimals. Width is relative to the available slide width; height is relative to the remaining slide height after margins and the title. Omitted or invalid height uses natural height, fitting within the slide; invalid width uses full width. Nested `layout.width` and `layout.height` take precedence. A 1px minimum height and 24px minimum width keep shapes measurable. All figures in one export use the first valid explicitly specified aspect ratio (otherwise 16:9), including the previews. The PPTX uses editable grouped shapes.

The Google Slides standard color shades ([HEX reference](https://kierandixon.com/google-sheets-colors/)) support dark-red, red, orange, yellow, green, cyan, cornflower-blue, blue, purple, magenta, gray/grey and black. Legacy olive, teal, violet, pink and brown map to green, cyan, purple, magenta and orange. Default blue RGB values have changed. Use `color: {palette: 'orange', reverse: true, sequential: true, invert: false}` to change shade order and swap fill/accent.

The Load Demo dropdown includes general Markdown and SmartArt examples. Download filenames use browser-local time and a summary of up to 20 Unicode code points from the exported items.

## Tech Stack

- Marked
- Turndown + turndown-plugin-gfm
- HTML5 / CSS3
- JavaScript (ES6+)
- Tailwind CSS

### Output profiles
Use **Doc / Slide** in the preview header to select a profile. Slide 16:9 and Slide 4:3 share Google Slides dimensions (10 × 5.625 / 10 × 7.5 in); table Full/Half heights are 420/210 and 600/300 CSS px respectively. In Render Settings, diagram width/height accept ratios, percentages or auto. Per-diagram `layout.width/height` override explicit `width/height`, then the profile defaults. Slide mode overrides Markdown aspect ratios with a warning; Doc mode uses the first valid explicit ratio. Settings persist without rewriting Markdown.

### Native flowcharts and nested lists
Fenced Mermaid blocks and optional `::: mermaid {"color":"green","width":"90%"}` wrapper support a limited flowchart grammar: TD/TB/LR/RL/BT, ASCII IDs, rectangle/rounded/ellipse/diamond nodes, --> and --- edges, |labels| and chains, one statement per line. Other syntax (including HTML, subgraphs and click directives) reports an error. Each diagram exports as native shapes and independent line segments (not attached connectors); complex routing can overlap. SmartArt supports nested title/body lists and `layout: {arrow:true}`. Both diagram types share the same slide profile and export. Unknown SmartArt variants warn and fall back to Row.
