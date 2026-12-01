# 系統架構（Architecture）

本文件描述 HTML-Markdown-to-Rich-Text-Converter 的實際程式架構、模組責任、資料流與擴充邊界。主要供開發者及 coding agents 使用；操作與語法範例見 [README](../README_zh_tw.md)，強制性開發規則見 [AGENTS.md](../AGENTS.md)，維護及測試指引見 [專案 Skill](../.cursor/skills/markdown-rich-text-converter/SKILL.md)。

基準：2026-12-01，commit `33a2871`。本文區分現行實作與尚未完成的擴充能力，不以規劃中的功能冒充既有功能。

## 1. 系統定位與部署邊界

- 單頁、純瀏覽器端應用，以 GitHub Pages 靜態部署為正式環境。
- 使用者輸入、HTML/Markdown 互轉、圖形排版、Canvas 預覽、剪貼簿及 PPTX 生成均在瀏覽器完成，不依賴應用程式後端、Apps Script 或伺服器端轉換 API。
- HTML/CSS/JavaScript 使用相對路徑，須能在 repository 子路徑下運作。
- `index.html` 載入既有 classic scripts 及 ES module 入口 `scripts/script.js`；目前是混合架構，沒有必要的前端打包步驟。
- Marked、Turndown/GFM、Tailwind CSS 等由既有 CDN 載入；PptxGenJS 4.0.1 在首次匯出時延遲載入（含 SRI）。外部函式庫可用性仍是執行依賴，不能宣稱完整離線。
- PWA 僅提供安裝與獨立視窗：`sw.js` 不攔截 fetch、不快取資源，只遷移清理本專案舊有 `md-preview-*` Cache Storage。

## 2. 整體架構

```mermaid
flowchart TD
    UI["index.html / script.js"] --> Editor["Editor modules / localStorage"]
    Editor --> Sync["preview-sync.js"]
    Profile["output-profiles.js"] --> Sync
    Sync --> Filter["filterMarkdown()"]
    Filter --> Parser["Marked + SmartArt/Mermaid block extension"]
    Parser --> HTML["DOM postprocessing / rich-text formatting"]
    HTML --> DOM["#preview-area"]
    HTML --> Figures["renderSmartArtFigures()"]
    Profile --> Figures
    Figures --> Smart["SmartArt list tree + layoutFigure()"]
    Figures --> Mermaid["parseFlowchart() + layoutMermaid()"]
    Smart --> Model["Shared figure/shape model"]
    Mermaid --> Model
    Model --> Canvas["diagram-canvas.js"]
    Canvas --> DOM
    DOM --> Copy["copy-rich-text.js / HTML clipboard"]
    Model --> PPTX["smartart-pptx.js / native editable PPTX"]
    Profile --> PPTX
    Clipboard["Clipboard HTML / plain text"] --> Paste["cleanPasteHtml / Turndown / Gmail converter"]
    Paste --> Editor
```

重要：Canvas 與 PPTX 是兩個獨立 renderer，皆讀取同一份圖形幾何模型。**PPTX 不應從預覽 PNG 反向轉換，也不應把整圖 PNG 當成唯一輸出。** 一般表格目前沿用富文本 HTML 複製流程，不是 PPTX 原生表格匯出。

## 3. 目錄與模組責任

| 路徑 | 責任 |
| --- | --- |
| [index.html](../index.html) | UI DOM、工具列、Doc/Slide 控制、Profile 與設定彈窗、classic script 載入順序 |
| [scripts/script.js](../scripts/script.js) | ES module 入口、初始化 localStorage 設定、事件綁定、語言更新 |
| [scripts/modules/editor/](../scripts/modules/editor/) | DOM 參照、編輯器設定、事件與操作、預覽同步、貼上、拖曳、Demo、設定彈窗 |
| [scripts/transform/](../scripts/transform/) | Markdown 正規化及貼上 HTML 清理 |
| [scripts/converters/](../scripts/converters/) | HTML→Markdown、Gmail 列印頁轉換、既有表格主題 |
| [scripts/preview/render-preview.js](../scripts/preview/render-preview.js) | Marked 解析後的 DOM 後處理、各 Rich Text Profile、表格與字型樣式 |
| [scripts/preview/output-profiles.js](../scripts/preview/output-profiles.js) | 共用輸出 Profile、投影片實體尺寸、表格寬高及圖形預設值 |
| [scripts/preview/smartart-markdown.js](../scripts/preview/smartart-markdown.js) | Marked block extension、SmartArt/Mermaid directive、資料型 options parser |
| [scripts/preview/render-smartart.js](../scripts/preview/render-smartart.js) | 圖形區塊協調、SmartArt list tree、Row/Column 排版、比例衝突提示 |
| [scripts/preview/mermaid-flowchart.js](../scripts/preview/mermaid-flowchart.js) | 限定 Mermaid flowchart 語法解析、節點分層、線段及標籤排版 |
| [scripts/preview/diagram-model.js](../scripts/preview/diagram-model.js) | 共用圖形座標、文字換行、比例解析、線段、bounds |
| [scripts/preview/diagram-canvas.js](../scripts/preview/diagram-canvas.js) | 將同一圖形模型繪成 Canvas PNG 預覽 |
| [scripts/preview/smartart-palettes.js](../scripts/preview/smartart-palettes.js) | Google Slides 色盤、色階與文字對比 |
| [scripts/export/smartart-pptx.js](../scripts/export/smartart-pptx.js) | 原生 PPTX 物件、群組 OOXML、實體尺寸、Blob、下載檔名 |
| [scripts/clipboard/](../scripts/clipboard/) | 剪貼簿讀取與 HTML 富文字輸出 |
| [scripts/modules/i18n/](../scripts/modules/i18n/) | 英文及繁體中文詞彙 |
| [styles/](../styles/) | 主介面、預覽區與程式碼樣式 |
| [e2e/](../e2e/) | Playwright 瀏覽器及 PPTX OOXML 回歸測試 |

### Classic scripts 與 ES modules

`filter-markdown.js`、`smartart-markdown.js`、`output-profiles.js`、`render-preview.js`、剪貼簿與 converter 等既有 classic scripts 由 HTML 依序載入。Marked 必須先於其 extension，`OutputProfiles` 必須先於預覽及 editor module 使用。

新的圖形功能主要以 ES modules 撰寫；`script.js` 與 editor 模組是整合入口。新增模組時維持單一責任與相對 import；不要為了使用 ES module 而重複定義 Profile 或直接複製 classic script 的邏輯。

## 4. 編輯器與輸出設定

### 4.1 資料流及狀態管理

- `script.js`：取得 DOM、建立 `createEditorSync()`、綁定 actions，載入設定及 Markdown。
- `settings.js`：localStorage key、預設值、正規化、Profile UI 與字型設定。
- `actions.js`：處理 Markdown input、格式切換、設定變更、複製、貼上、Demo、PPTX 下載等事件。
- `preview-sync.js`：`updateEditorPreview()` 先呼叫 `updatePreview()`，再呼叫 `renderSmartArtFigures()`；保留最新圖形模型陣列供匯出使用。
- `demo-markdown.js`：維護 Demo 內容；新增語法應提供相對應的範例及雙語名稱。

localStorage 目前保存 `markdown_content`、`rich_text_format`、`output_profile_doc`、`output_profile_slide`、`smartart_width`、`smartart_height` 及原有文件/投影片設定。Doc/Slide 各自保留最近 Profile，但目前 Slide 設定跨 16:9/4:3 共用，並非每個 Profile 各有完整的獨立設定物件。

切換模式或 Profile 原則上不改寫 Markdown。Gmail Printable 來源轉換屬於明確選擇該格式或貼上時的特殊操作，不是一般切換的副作用。

### 4.2 OutputProfiles

`output-profiles.js` 是跨 renderer 的尺寸來源。Doc Profile 為 `sop`、`plain`、`gmail-printable`；Slide Profile 為 `slide-16-9`、`slide-4-3`。

| Profile | Google Slides 實體尺寸 | PPTX EMU（寬 × 高） | 表格 Full / Half 寬 | 表格 Full / Half 高 |
| --- | --- | --- | --- | --- |
| Slide 16:9 | 10 × 5.625 in | 9144000 × 5143500 | 960 / 450 px | 420 / 210 px |
| Slide 4:3 | 10 × 7.5 in | 9144000 × 6858000 | 960 / 450 px | 600 / 300 px |

表格高度依 96 CSS px/in、垂直保留 120px 計算，Auto 不強制尺寸。這是 HTML 富文字表格的設定值，Google Slides 剪貼簿實際行為仍需驗收。不要把 CSS px 直接當成 PPTX 的英吋或 EMU。

### 4.3 圖形設定優先順序

- 寬高：`layout.width/height` → Markdown 明示 `width/height` → Slide 設定 → 預設值。
- 尺寸接受 0–1 數值比例與大於 0%、小於等於 100% 的百分比字串；無效值使用 fallback。現行實作使用 nullish 優先選擇，若高優先欄位存在但無效，會直接回到 Profile/預設，而不是嘗試下一個 Markdown 欄位。
- Slide 模式由 Profile 決定全文件 aspect ratio；與 Markdown 明示比例不同時顯示提示。
- Doc 模式沿用第一個有效 Markdown 明示比例，無指定時 16:9；同一 PPTX 僅有一種頁面尺寸。
- SmartArt 自動高度保留自然內容高度並視需要縮小；Mermaid 目前 Auto 以可用高度排版，兩者不是同一種自然高度演算法。

## 5. Markdown 與富文本管線

### 5.1 正向預覽

```text
Markdown → filterMarkdown → previewMarkdownParser.parse
         → updatePreview 的 DOM 後處理與 Profile 格式
         → #preview-area → renderSmartArtFigures
```

`filter-markdown.js` 負責清單縮排、空白、粗體等既有正規化；處理一般文字時應保護 fenced code、inline code 及巢狀清單縮排。Marked block extension 將 SmartArt/Mermaid 轉成帶有 `data-smartart` 設定與 `.smartart-source` 的 figure DOM。一般 Markdown 保持原本 Marked 管線。

`render-preview.js` 處理標題、表格、code block、巢狀清單、字級、行高等 DOM 格式。圖形 renderer 在這之後運作，對有效區塊產生 `.smartart-image`，保留來源供後續剪貼簿處理。

### 5.2 富文本輸出與反向貼上

`copy-rich-text.js` 的 `buildRichTextClipboardHtml()` 複製預覽 DOM，處理圖形來源與圖片替換，建構適合文件/簡報貼上的 HTML；圖形可編輯輸出應使用 PPTX，而非 HTML 剪貼簿。

反向資料流：

```text
Clipboard HTML / text
    → read-clipboard / paste.js
    → clean-paste-html + HTML-to-Markdown (Turndown/GFM)
      或 Gmail Printable 專用 converter
    → sanitizePastedMarkdown
    → replace / append / prepend
    → Markdown editor + localStorage + preview
```

## 6. 共用圖形管線

### 6.1 Parser 與語意模型

- SmartArt：`smartart-markdown.js` 解析 directive、layout、variant、options 與 Markdown list tokens；設定是 data-only object parser，不執行 JavaScript。
- `render-smartart.js` 的 list tree 保留每項 `text`、`number`、`children`、`images` metadata。Row/Column 版型以 `layouts` alias map 選擇，尚非完整可插拔 registry。
- Mermaid：`parseFlowchart()` 產生 `{direction, nodes, edges}`；目前支援 TD/TB/BT/LR/RL、基本節點、線段、箭頭、連線標籤與串接，限定 ASCII node ID、每行一個陳述式。未支援語法明確報錯。
- 不要直接執行 directive、Mermaid click handler 或外部 HTML。新增 parser 應延續現有資料型解析與限制。

### 6.2 Layout engine 與 Diagram Model

SmartArt 的 `layoutFigure()`、Mermaid 的 `layoutMermaid()` 是各自的 layout engine，皆產生相同的 figure/shape 資料契約。現行共用輔助函式位於 `diagram-model.js`。

```js
// 示意：目前使用普通 JavaScript object，並非正式 TypeScript schema。
const figure = {
  width: 540, height: 303.75, aspectRatio: "16:9",
  fontFace: "Noto Sans TC", title: "", labels: ["研究問題"],
  shapes: [
    { kind: "roundRect", x: 100, y: 40, width: 340, height: 60,
      fill: "cfe2f3", stroke: "3d85c6", textColor: "073763",
      lines: ["研究問題"], fontSize: 20, textPadding: 8 },
    { kind: "line", x: 270, y: 100, width: 0, height: 30,
      x1: 270, y1: 100, x2: 270, y2: 130,
      stroke: "465362", arrow: true }
  ]
};
```

- 邏輯座標：寬固定 540，16:9 高 303.75，4:3 高 405，預設邊距 14；不是 CSS 實體畫布尺寸。
- Shape 欄位包括位置、寬高、kind、色彩、文字換行、字級、內距、粗體、陰影等；支援基本 rotation/opacity 欄位。
- 未指定 kind 的既有 SmartArt 視為矩形；line 有端點及 arrow 欄位。Canvas 與 PPTX 共用這份資料，不各自重新 layout。
- `wrapText()` 使用 Canvas 文字測量及 Intl.Segmenter（可用時），避免中英文換行與寬高配置分散實作。
- `boundsOf()` 目前計算 axis-aligned bounds；不包含完整旋轉外框或所有陰影範圍。
- 目前仍沒有完整 Image shape 渲染/匯出、動態連接關係或正式版本化 IR schema，請勿視為已完成。

### 6.3 Canvas Renderer

`diagram-canvas.js` 的 `drawFigure(canvas, context, figure)` 讀取 figure，繪製形狀、填色、線條、箭頭及文字，再由呼叫端產生 PNG data URL。預覽縮放只應影響顯示解析度，不改動 layout engine 的座標。

### 6.4 PPTX Renderer

`smartart-pptx.js` 提供：

1. `createSmartArtPptxBlob(figures)`：延遲載入 PptxGenJS、建立 Google Slides 相容畫布、每 figure 一頁。
2. `addFigureSlide()`：邏輯座標等比換算為英吋；文字大小及線寬換算為 points；使用原生形狀/文字與線段。
3. JSZip 與 XML DOM：寫入 `p:sldSz` 標準類型及尺寸，將原生物件包入 `p:grpSp`，群組座標及 bounds 使用 EMU。
4. `smartArtFilename()`、`downloadSmartArtPptx()`：時間＋內容摘要檔名、Blob URL 及清理。

不應在 export 階段額外以每張圖的群組 bounds 做第二次 fit-to-slide，否則會抵消 width/height 的輸出設定。Google Slides 是否辨識頁面分類、跨檔複製尺寸與解除群組效果，需以實際匯入驗證，不能僅憑 XML 測試推論。

## 7. 擴充設計與維護指引

### 7.1 新 SmartArt 版型

1. 在語意模型保留需要的清單層次、編號或內容，不為了單一版型提前扁平化。
2. 擴充 layout alias/registry 與對應 layout function；使用共用比例、色盤、文字測量及 figure model。
3. 新幾何 kind 必須同時檢查 Canvas 與 PPTX renderer 支援情形，不能僅加預覽。
4. 新增 Demo、雙語文案、README 語法及模型／PPTX 回歸測試。

原則：版型只決定如何從語意資料產生 shapes，不負責 DOM UI、下載或管理 localStorage。現行部分 SmartArt layout 還在 `render-smartart.js`，未來新增版型時可依需求拆分，避免建立平行匯出流程。

### 7.2 新圖形格式（draw.io 等）

預定資料流為「格式 parser → 語意資料/原始幾何 → 共用 figure model → Canvas + PPTX」。draw.io XML parser、壓縮/未壓縮文件、多頁處理及原生圖片輸出尚未實作（[#7](https://github.com/pulipulichen/HTML-Markdown-to-Rich-Text-Converter/issues/7)）。保留來源座標及顏色，使用統一 Profile，不為每種格式新增獨立的 PPTX 產生器。

### 7.3 修改工作定位

- 新增 Profile 或調整頁面尺寸：先修改 `output-profiles.js`，檢查 editor UI、表格、figure layout、PPTX metadata 及文件。
- 修改圖形版型：先修改語意 parser/layout；如新 shape kind 必要才擴充兩個 renderer。
- 修改 Markdown 一般格式：優先 `filter-markdown.js` 與 `render-preview.js`，保護 diagram fenced blocks。
- 修改剪貼簿：在 clipboard/paste pipeline 處理，避免污染圖形匯出。
- 修改 UI：同步 `index.html`、settings/actions、兩種 i18n 與 E2E。

## 8. 測試與部署

遵照 [AGENTS.md](../AGENTS.md) 與專案 Skill。使用 Podman 測試環境：

```bash
podman compose run --rm test-runner
```

CI 由 [e2e.yml](../.github/workflows/e2e.yml) 觸發，涵蓋 Markdown/貼上、表格、設定、PWA、i18n 與圖形匯出。圖形相關核心測試：

- `e2e/smartart.spec.js`：SmartArt 語法、色盤、尺寸、檔名、原生群組。
- `e2e/output-profiles.spec.js`：Doc/Slide 切換、4:3 表格、圖形寬高及持久化。
- `e2e/mermaid.spec.js`：限定語法、混合預覽、幾何、PPTX 原生物件 XML、巢狀/箭頭。
- `e2e/slide-format.spec.js`：表格 HTML、字級、行高及舊 Slide 行為。

測試應包含真實瀏覽器預覽、匯出 PPTX 解包後的 OOXML 檢查、兩種頁面尺寸，以及需要時的 Google Slides 人工匯入與複製驗收。GitHub Pages 部署成功不等於 E2E 通過，也不等於 Google Slides 相容性通過。

## 9. 現行限制與待辦

- Mermaid 為限定 flowchart parser，不是完整 Mermaid 語言；複雜線段/回路可能交疊，原生線段尚未動態吸附節點。
- Shape/Line/Text 共用模型已具基礎，但完整版型 registry、原生圖片、旋轉 bounds 等仍待 [#11](https://github.com/pulipulichen/HTML-Markdown-to-Rich-Text-Converter/issues/11) 完善。
- draw.io 匯入尚未實作。
- Google Slides 真實匯入、跨簡報複製、解除群組、表格剪貼簿相容性仍需人工驗收。
- `parseSmartArtOptions()` 只保證 directive 為 data-only parser；一般 Markdown/HTML 的整體消毒安全性不得因此視為已完全驗證。

本文件應隨 parser、Profile、layout、renderer、export、狀態管理及部署架構的重大修改一起更新。使用者操作說明放在 README，開發限制放在 AGENTS.md，詳細維護步驟放在 Skill，避免重複維護互相矛盾的架構描述。
