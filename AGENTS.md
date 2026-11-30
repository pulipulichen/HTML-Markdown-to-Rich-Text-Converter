# 專案規則

- 本專案以 GitHub Pages 為正式部署目標。功能必須能直接從 GitHub Pages 提供的靜態 HTML、CSS 與 JavaScript 執行。
- Markdown 解析、預覽和檔案匯出都在瀏覽器執行。Node.js、容器和其他開發工具可用於開發與測試，網站執行時不依賴伺服器端程式、Apps Script 或部署環境變數。
- 專案內資源使用相對路徑，並驗證網站從 `/HTML-Markdown-to-Rich-Text-Converter/` 子路徑開啟時仍可使用。
