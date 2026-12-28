# 系統架構（Architecture）

本文件描述 HTML-Markdown-to-Rich-Text-Converter 的實際程式架構、模組責任、資料流與擴充邊界。主要供開發者及 coding agents 使用；操作與語法範例見 [README](../README_zh_tw.md)，強制性開發規則見 [AGENTS.md](../AGENTS.md)，維護及測試指引見 [專案 Skill](../.cursor/skills/markdown-rich-text-converter/SKILL.md)。

基準為目前 `main` 分支。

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
    Figures --> Drawio["readDrawio() + layoutDrawio()"]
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
| [scripts/converters/](../scripts/converters/) | HTML→Markdown、Gmail 列印頁轉換、表格樣式套用 |
| [scripts/preview/render-preview.js](../scripts/preview/render-preview.js) | Marked 解析後的 DOM 後處理、各 Rich Text Profile、表格與字型樣式 |
| [scripts/preview/output-profiles.js](../scripts/preview/output-profiles.js) | 共用輸出 Profile、投影片實體尺寸、表格寬高及圖形預設值 |
| [scripts/preview/smartart-markdown.js](../scripts/preview/smartart-markdown.js) | Marked block extension、SmartArt/Mermaid/Draw.io directive、資料型 options parser |
| [scripts/preview/render-smartart.js](../scripts/preview/render-smartart.js) | 圖形區塊協調、SmartArt list tree、Row/Column 排版、圖形解析時序、比例衝突提示 |
| [scripts/preview/mermaid-flowchart.js](../scripts/preview/mermaid-flowchart.js) | 限定 Mermaid flowchart 語法解析、節點分層、線段及標籤排版 |
| [scripts/preview/smartart-layouts.js](../scripts/preview/smartart-layouts.js) | SmartArt 版型註冊、清單圖形排版、文字尺寸限制 |
| [scripts/preview/drawio.js](../scripts/preview/drawio.js) | XML 及壓縮頁面解析、相對座標、標籤降級、原生連接線與群組資料 |
| [scripts/preview/diagram-images.js](../scripts/preview/diagram-images.js) | 圖片載入、包含或裁切、Canvas 和 PPTX 共用圖片 |
| [scripts/preview/diagram-model.js](../scripts/preview/diagram-model.js) | 共用圖形座標、文字換行、比例解析、線段、bounds |
| [scripts/preview/diagram-canvas.js](../scripts/preview/diagram-canvas.js) | 將同一圖形模型繪成 Canvas PNG 預覽 |
| [scripts/preview/smartart-palettes.js](../scripts/preview/smartart-palettes.js) | Google Slides 色盤、SmartArt 實色階、表格語意色與文字對比 |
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
- `appearance.js`：外觀欄位與色票預覽、既有偏好遷移，以及共用色盤、寬度、高度和 SmartArt 設定的正規化。
- `actions.js`：處理 Markdown input、格式切換、設定變更、複製、貼上、Demo、PPTX 下載等事件。
- `preview-sync.js`：`updateEditorPreview()` 先呼叫 `updatePreview()`，再呼叫 `renderSmartArtFigures()`；保留最新圖形模型陣列供匯出使用。
- `demo-markdown.js`：維護 Demo 內容；新增語法應提供相對應的範例及雙語名稱。

localStorage 保存 `markdown_content`、`rich_text_format`、`output_profile_doc`、`output_profile_slide`、`render_appearance` 及原有文字排版設定。Doc/Slide 各自保留最近 Profile，兩者共用外觀。工具列和設定視窗依開啟狀態移動同一組 Doc/Slide 與 Profile 控制項。

Render Settings 以 Document、Appearance、Typography、SmartArt、Table 分頁呈現，開啟時先顯示 Document。每個分類的重設只更新該分類管理的設定，不變更 Doc/Slide 模式或 Profile。程式碼區塊轉單格表格的初始預設為關閉；已儲存的使用者選擇仍優先載入。Appearance 的色盤及尺寸是表格與圖形共用設定，SmartArt 色階與字級則可獨立重設。

`render_appearance` 建立後即為執行時唯一外觀來源。第一次載入按欄位遷移，優先沿用有別於舊預設的 SmartArt 值，其次沿用表格值，最後才沿用已儲存的 SmartArt 預設值。舊表格半寬換算為 450/960（46.875%）。有衝突時設定視窗會提示，舊 key 保留供查閱。重設會儲存全新的預設狀態。

切換模式或 Profile 原則上不改寫 Markdown。Gmail Printable 來源轉換屬於明確選擇該格式或貼上時的特殊操作，不是一般切換的副作用。

### 4.2 OutputProfiles

`output-profiles.js` 是跨 renderer 的尺寸來源。Doc Profile 為 `sop`、`plain`、`structure-only`、`gmail-printable`；Slide Profile 為 `slide-16-9`、`slide-4-3`。`structure-only` 保留 Markdown 原始標題層級並略過來源的表格及文字外觀套用，複製時表格另加全寬與黑色格線；預覽仍使用網站 CSS 輔助辨識結構。

| Profile | Google Slides 實體尺寸 | PPTX EMU（寬 × 高） | 表格 Full / Half 寬 | 表格 Full / Half 高 |
| --- | --- | --- | --- | --- |
| Slide 16:9 | 10 × 5.625 in | 9144000 × 5143500 | 960 / 450 px | 420 / 210 px |
| Slide 4:3 | 10 × 7.5 in | 9144000 × 6858000 | 960 / 450 px | 600 / 300 px |

表格高度依 96 CSS px/in、垂直保留 120px 計算，Auto 不強制尺寸。這是 HTML 富文字表格的設定值，Google Slides 剪貼簿實際行為仍需驗收。不要把 CSS px 直接當成 PPTX 的英吋或 EMU。

### 4.3 外觀設定優先順序

- SmartArt 有效 `layout.size` 或 `size` 同時指定寬高。各軸其餘的優先順序為 `layout.width/height`、Markdown 的 `width/height`、渲染預設值。
- 尺寸依序採用有效 Markdown 區塊參數、共用外觀設定及 Profile 預設。可用大於 0 且不超過 1 的小數、百分比或 Auto。一般 Doc 表格寬度為百分比，`structure-only` 一律以 100% 寬度輸出；Doc 表格列高依內容自然呈現，不套用共用外觀的高度設定或任何投影片高度基準；共用外觀高度仍適用於圖形及 Slide 表格。Slide 表格及圖形各自依同一 Profile 的可用區域換算。Auto 的 HTML 表格不強制尺寸。
- 同一份色盤供表頭、次要表頭、交錯列與 SmartArt 使用，各類形狀保留自己的色彩角色。SmartArt 依元素順序或階層深度取樣，較長的清單在相鄰色階之間插值。每個模型 shape 只存一個實色填滿值，Canvas 和 PPTX 直接讀取該值。語意色及 Draw.io 來源色保留。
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

`render-preview.js` 處理標題、表格、code block、巢狀清單、字級、行高等 DOM 格式。所有表格均保留解析後的列欄及格線，不因儲存格空白自動裁切欄位或推斷 colspan；空白儲存格使用不換行空格維持預覽和剪貼簿中的可填寫結構，保留明確指定的 HTML colspan/rowspan 與 `<br>`。圖形 renderer 在這之後運作，對有效區塊產生 `.smartart-image`，保留來源供後續剪貼簿處理。

### 5.2 富文本輸出與反向貼上

`copy-rich-text.js` 的 `buildRichTextClipboardHtml()` 複製預覽 DOM，處理圖形來源與圖片替換，建構適合文件/簡報貼上的 HTML；圖形可編輯輸出應使用 PPTX，而非 HTML 剪貼簿。

`structure-only` 複製時保留標題、段落、清單、粗體、斜體、刪除線、表格、連結與圖片，以及表格合併、連結和圖片需要的結構屬性；移除來源字型、色彩及表格配色等樣式。表格預設使用 100% 寬度、黑色外框與儲存格格線。Google 文件對裸 `<del>` 標籤的支援不一致，因此輸出時額外加上刪除線 CSS。目標編輯器仍可能替語意標籤新增直接格式；Google 文件的「清除格式」會移除文字強調，因此不能以它保證同時保留粗斜體與刪除線。不同文件或編輯器可能仍需調整標題、欄寬與圖片大小。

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
- `render-smartart.js` 的 list tree 保留每項 `text`、`number`、`children`、`images` metadata。Row/Column 以別名相容既有語法，其他版型在 `SMARTART_LAYOUTS` 註冊。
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
- 未指定 kind 的既有 SmartArt 視為矩形；line 有端點及 arrow 欄位。Canvas 與 PPTX 共用資料與幾何。Draw.io 可透過 `groupPath` 說明原生子群組，並以連接線起終點的節點 ID 保留端點關聯。圖片 shape 共用裁切後的 PNG 資料。
- `wrapText()` 使用 Canvas 文字測量及 Intl.Segmenter（可用時），避免中英文換行與寬高配置分散實作。
- `boundsOf()` 依圖形旋轉後的外接矩形計算群組範圍。陰影不計入群組尺寸。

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

### 7.2 Draw.io 與圖片

Draw.io 資料流為「檔案或 Markdown XML → XML parser → 圖形幾何 → Canvas 和原生 PPTX」。每頁獨立解析，壓縮頁面使用瀏覽器的 `DecompressionStream`。來源標籤會轉為純文字，嵌入的 HTML 與外部資源僅留在輸入資料。圖形縮放共用 Profile；受支援的原始色彩、位置與群組會寫入同一套模型。

圖片卡片和 Draw.io 預覽可能非同步完成。`preview-sync.js` 以目前的修訂編號更新下載資料，避免較早的預覽工作覆蓋使用者後續輸入。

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
- Draw.io 匯入支援基本圖形與連接線。樣式、特殊圖庫及複雜路由可能簡化，會顯示對應提示。
- Google Slides 真實匯入、跨簡報複製、解除群組、表格剪貼簿相容性仍需人工驗收。
- `parseSmartArtOptions()` 只保證 directive 為 data-only parser；一般 Markdown/HTML 的整體消毒安全性不得因此視為已完全驗證。

本文件應隨 parser、Profile、layout、renderer、export、狀態管理及部署架構的重大修改一起更新。使用者操作說明放在 README，開發限制放在 AGENTS.md，詳細維護步驟放在 Skill，避免重複維護互相矛盾的架構描述。
