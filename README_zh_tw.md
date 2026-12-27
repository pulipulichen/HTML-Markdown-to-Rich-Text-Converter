# HTML-Markdown-to-Rich-Text-Converter

[English](./README.md) | [繁體中文](./README_zh_tw.md) | [系統架構](./docs/ARCHITECTURE.md)

即時將 Markdown 轉換為 HTML 富文本預覽的工具，支援富文本貼上轉 Markdown、富文本複製與雙語介面，協助你在撰寫時同步確認內容與排版。

- **線上預覽**：[https://pulipulichen.github.io/HTML-Markdown-to-Rich-Text-Converter/](https://pulipulichen.github.io/HTML-Markdown-to-Rich-Text-Converter/)
- **專案網址**：[https://github.com/pulipulichen/HTML-Markdown-to-Rich-Text-Converter](https://github.com/pulipulichen/HTML-Markdown-to-Rich-Text-Converter)

## 主要功能

- 即時解析 Markdown 並顯示 HTML 預覽
- 富文本貼上轉 Markdown（支援取代 / 附加 / 前置模式）
- 一鍵複製預覽區為富文本到剪貼簿
- SmartArt 即時圖片預覽及可編輯的 PPTX 匯出
- Gmail 列印頁格式：把 Gmail 列印頁轉成便於保存的 Markdown（移除 Gmail 頁首與簽名檔，並把信件表格攤平成一般內容）
- 支援英文與繁體中文介面切換
- 記住編輯內容、貼上模式、標題層級（localStorage）
- 可調整最頂層標題層級（h1-h6）
- 支援 PWA 安裝及獨立視窗（不使用 Service Worker 資源快取，不保證離線使用）

## 匯出 SmartArt 到 Google 簡報

把下面的 Markdown 貼到左側輸入區，右側會顯示圖形。

```markdown
# 迎戰AI時代

::: layout 目錄
::: smartart {"color": "blue"}

1. 知識獲取篇
2. 文獻探索篇
3. 語意分析篇
4. 學術倫理篇
```

點右上角的「下載 SmartArt PPTX」，把檔案上傳到 Google Drive，再用 Google 簡報開啟。每個 SmartArt 或 Mermaid 區塊，以及 Draw.io 的每個頁面，各占一張投影片。選取整組圖形即可複製到其他簡報，取消群組後可以個別編輯色塊和文字。

`::: layout 目錄` 會把緊鄰區塊前的 H1 放進圖形，並預設標亮第一項。可用 `"highlight": 2` 標亮第二項，或以 `"highlight": 0` 關閉標亮。有多個區塊時，可以用單獨一行 `:::` 結束每個區塊。

**設定範例：** `::: smartart {color: 'green', width: 0.6}`（也接受標準 JSON、尾逗號）。`width` 為原可用寬度的 0–1 比例（預設 1），水平置中；`layout.width` 優先，極窄時以 24px 為最小實體寬度。`smartart:column` 為欄式排列。

色盤採用 [Google 投影片色階](https://kierandixon.com/google-sheets-colors/)和 [AppsScript-Google-Slide-Template-Lib](https://github.com/pulipulichen/AppsScript-Google-Slide-Template-Lib) 的棕色色階，並相容舊名稱 olive、teal、violet、pink、grey。可用 `color: {palette: 'orange', reverse: true, sequential: true, invert: false}` 延用既有色階順序與填色選項，明確設為 `invert: true` 可使用原有的淺色底。區塊內的 `colorProgression` 接受 `light-to-dark`、`dark-to-light`、`uniform`，`fontSize` 可指定 SmartArt 標籤的最大字級（pt）。

使用 `::: smartart {"aspectRatio":"4:3","width":"90%","height":"70%"}` 切換為 4:3 投影片（預設 16:9）。寬高接受大於 0 且小於等於 1 的比例數值，或含小數的百分比字串。寬度以投影片可用寬度為基準；高度以扣除標題與頁邊距後的剩餘高度為基準。未指定或無效高度採自動高度並限制在畫布內，無效寬度採渲染預設值。巢狀 `layout.width`、`layout.height` 優先。最小寬高分別為 24px、1px。Doc 模式採第一個有效的明示比例（預設 16:9）。Slide 模式採選定的 Profile 比例。每份 PPTX 的頁面尺寸與其預覽一致。

「載入範例」可依分類與關鍵字搜尋一般 Markdown、SmartArt、Mermaid 和 Draw.io 範例。下載檔名使用瀏覽器本機時間與最多 20 個 Unicode 字元的項目摘要。

## 技術堆疊

- Marked
- Turndown + turndown-plugin-gfm
- HTML5 / CSS3
- JavaScript (ES6+)
- Tailwind CSS

### 輸出 Profile
Doc 模式的「只保留結構」保留 Markdown 原始標題層級、段落、清單、連結、表格與圖片，複製時移除字型、顏色及來源表格配色等格式，但保留粗體、斜體、刪除線與超連結等語意格式；合併儲存格、連結網址和圖片替代文字也會保留。表格例外：預設為 100% 寬並加上黑色外框和格線。預覽只是結構示意，無法預先顯示目標文件的樣式。

貼到 Google 文件時請使用一般貼上。Google 文件可能仍替標題和段落加入貼上格式：選取剛貼上的範圍，再按 `Ctrl+\`（Mac 為 `⌘+\`）清除格式，讓文字和標題使用該文件的段落樣式。若希望保留粗體、斜體與刪除線，請不要清除整段格式；表格框線、欄寬和圖片大小仍可能需要手動調整。不同編輯器與圖片來源的貼上結果可能不同。

在「渲染設定 → 外觀」選擇表格與圖形共用的色盤、寬度與高度。可用「載入範例 → 共用外觀與色階」比較表格及兩個漏斗。寬高接受 100%、75%、50% 等預設、自訂百分比、小數比例及 `auto`。留空時由輸出設定檔決定。Slide 模式的表格預設寬 960 CSS px，高度在 16:9 為 420 px、4:3 為 600 px。一般 Doc 格式的表格採相對寬度，「只保留結構」的表格固定輸出 100% 寬；Doc 表格列高依內容自然呈現，不受外觀的高度設定影響。外觀高度仍適用於兩種模式的圖形，以及 Slide 模式的表格；Slide 表格選擇 Auto 時依內容決定高度。SmartArt 預設使用可用全寬和自動高度。

「SmartArt → 色階方向」可切換由淺到深、由深到淺或單色，並同步套用到預覽及可編輯的 PPTX。表格的表頭與交錯列保有各自的配色規則。比較圖與文氏圖的個別配色、目錄的強調色、Draw.io 原始色彩仍保留。

設定依序採用有效的 Markdown 區塊覆寫、共用外觀及輸出設定檔。SmartArt 的 `layout.size` 或 `size` 可同時指定寬高，否則各軸依序採用 `layout.width/height`、`width/height`。Slide 頁面比例依設定檔決定（16:9 為 10 × 5.625 英吋，4:3 為 10 × 7.5 英吋）。Doc 採第一個有效的圖形區塊比例，預設 16:9。

每個瀏覽器只會遷移一次舊設定。優先採用與舊預設不同的 SmartArt 值，其次採用已儲存的表格值，再其次採用已儲存的 SmartArt 預設值。舊版表格的半寬會轉成 46.875%，保留 450 px。舊設定仍留在瀏覽器儲存空間。重設會恢復輸出設定檔預設值與由淺到深色階。

### 原生流程圖與巢狀清單
支援 mermaid fenced code block 與外層 `::: mermaid {"color":"green","width":"90%"}`。第一版限定 TD/TB/LR/RL/BT、ASCII 節點 ID、矩形、圓角、橢圓、菱形、箭頭與線段、連線標籤及串接，每行一個陳述式。其他語法（HTML、subgraph、click 等）顯示錯誤。PPTX 每圖一頁，原生線段可編輯但不隨節點移動自動吸附；複雜流程可能交疊。SmartArt 支援巢狀標題／內容、layout.arrow，未知版型提示並回退 Row。Mermaid 與 SmartArt 共用 Profile 與匯出器。

### SmartArt 版型

- `row` 和 `column` 將第一層項目當作標題，巢狀項目當作說明。Row 的 `"73"` 向右錯開、`"91"` 向左錯開、`"82"` 對齊。Column 的 `"73"` 向下錯開、`"19"` 向上錯開、`"46"` 對齊。用 `layout: {"direction":"73","arrow":true}` 加入連接箭頭。
- Row 或 Column 卡片可在標題行或子清單加入 Markdown 圖片。預設完整置入，`"imageFit":"cover"` 可裁切填滿。支援相對網址、允許跨來源存取的 HTTP(S) 圖片，以及 PNG、JPEG、WebP、GIF data URL。圖片載入失敗時會保留替代文字及提示。PPTX 圖片可單獨替換。
- `process` 以水平箭頭表示步驟，也可設 `"direction":"vertical"`。 `matrix` 預設 2×2，可用 `columns`、`rows` 或 `"auto":true` 調整。 `comparison` 使用等寬比較欄，接受 `colors` 陣列。
- `timeline` 等距排列里程碑，支援 `"direction":"vertical"`。 `pyramid` 和 `funnel` 表示概念上的階段，漏斗可用 `quantities` 陣列標示數量。
- `cycle` 接受 3 至 12 個步驟，可設定 `center` 與 `"clockwise":false`。 `radial` 以第一項為核心，周圍可配置最多 12 個子項。 `hierarchy` 依巢狀清單連接父子節點，支援 `"direction":"horizontal"`。 `venn` 接受兩個集合，並可用 `intersection` 設定交集文字，面積採示意比例。

### 匯入 Draw.io

點「匯入 Draw.io」選取 2 MB 以內的 `.drawio` / `.xml` 檔案或貼上 XML。也可以直接寫 fenced `drawio` 區塊，外層可加 `::: drawio {"color":"blue","width":"90%","height":"80%"}` 與結尾 `:::`。壓縮與未壓縮檔案均可逐頁預覽及匯出，保留基本圖形、文字、原生群組與座標關係。PPTX 以可編輯的直線段表示連接線，有指定來源或目標節點時會保留端點關聯。進階圖形、走線與格式會簡化並顯示提示。HTML 標籤轉為純文字，內嵌資源不會載入。轉換在瀏覽器內完成。
