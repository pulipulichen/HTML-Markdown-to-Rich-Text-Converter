# HTML-Markdown-to-Rich-Text-Converter

[English](./README.md) | [繁體中文](./README_zh_tw.md)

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

## Tech Stack

- Marked
- Turndown + turndown-plugin-gfm
- HTML5 / CSS3
- JavaScript (ES6+)
- Tailwind CSS
