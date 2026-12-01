# 專案規則

- 本專案以 GitHub Pages 為正式部署目標。功能必須能直接從 GitHub Pages 提供的靜態 HTML、CSS 與 JavaScript 執行。
- Markdown 解析、預覽和檔案匯出都在瀏覽器執行。Node.js、容器和其他開發工具可用於開發與測試，網站執行時不依賴伺服器端程式、Apps Script 或部署環境變數。
- 專案內資源使用相對路徑，並驗證網站從 `/HTML-Markdown-to-Rich-Text-Converter/` 子路徑開啟時仍可使用。

- PWA 僅保留安裝與獨立視窗功能，不得透過 Service Worker 預快取、執行期間快取或攔截資源請求；使用瀏覽器原生 HTTP 快取機制。保留原本的 `sw.js` 路徑以清除既有 `md-preview-*` 快取，不得清除其他網站應用程式的快取或 localStorage。

- SmartArt PPTX 以 Google Slides 原生頁面為相容性基準：16:9 使用 10 × 5.625 英吋（9144000 × 5143500 EMU），4:3 使用 10 × 7.5 英吋；不要使用 PowerPoint 的 13.3333 × 7.5 英吋寬螢幕尺寸。圖形、群組、字級及間距須依同一實體比例匯出，維持原生可編輯性。

- 開發前參考 [系統架構文件](docs/ARCHITECTURE.md) 及 [.cursor 專案 Skill](.cursor/skills/markdown-rich-text-converter/SKILL.md)。修改 parser、Profile、圖形模型、renderer、PPTX 匯出、狀態管理或部署架構時，若影響既有架構說明，應同步更新 `docs/ARCHITECTURE.md`；不得將尚未完成的能力描述為已實作。新增圖形格式/版型優先重用共用圖形模型及匯出流程。
