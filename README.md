# Invoice AI Scanner

## 安全版使用說明

此版本由同源 Node.js 後端呼叫 Gemini。瀏覽器只呼叫 `/api/analyze-invoice`，不再使用 Gemini SDK 或 API 金鑰。

### 本機測試

1. 使用 Node.js 22.9 以上，執行 `npm install`。
2. 複製 `.env.example` 為 `.env.local`，**只在本機**填入自己的 GEMINI_API_KEY，不要提交此檔或將金鑰貼入聊天。
3. 執行 `npm run dev`，開啟 http://127.0.0.1:3000/。開發模式只接受本機連線。
4. `npm test` 使用模擬 Gemini 執行權限、輸入及錯誤測試，不消耗 AI 額度。

### 現有雲端平台：Netlify Functions（待預覽驗收）

- Netlify Functions 使用 /api/analyze-invoice，JSON 上限 4 MiB，原檔建議不超過 3 MB。
- 平台環境變數需設定在函式 runtime：GEMINI_API_KEY（僅後端）、獨立的 APP_ACCESS_TOKEN（至少 32 字元可列印 ASCII、不得含空格）、APP_ORIGIN（例如 https://你的部署網域，無尾斜線；預覽與正式分別設定）。不要以 VITE_ 開頭，不要提交 .env 或金鑰。
- 設定尚未完整時 API 回傳 503，不會呼叫 Gemini；未登入回傳 401。UI 僅在 401 時要求輸入 App 專用密碼，存在當次頁面記憶體、不持久化；Gemini 金鑰永遠不送至瀏覽器。
- 目前每執行個體限制 12 次／分鐘與同時 2 次。Serverless 會擴展多執行個體，正式上線前仍須設定 Google API 專用金鑰、配額與預算，並視需求設定平台整體限流。
- 先在 PR Preview 設定非正式測試金鑰及獨立密碼，驗證 401、400、正常的測試請求與前端建置不含金鑰；正式部署須另行驗收。注意：已部署舊前端曾內嵌真實金鑰的話，必須撤銷並替換。

### 自管 Node.js 正式部署（替代方案，尚未啟用）

- 請使用可執行 Node.js 的主機；GitHub Pages 只提供靜態檔，不能執行這個 API。
- 執行 `npm run build` 後 `npm start`。設定伺服器環境變數 GEMINI_API_KEY、APP_ACCESS_TOKEN（獨立、隨機、至少 32 字元的密碼）與 APP_ORIGIN（瀏覽器實際完整 origin，例如 https://app.example.com，無尾斜線）。
- 瀏覽器登入帳號為 app，密碼為 APP_ACCESS_TOKEN。不要公開此密碼。正式模式沒有密碼就拒絕啟動。若要讓遠端使用，需由可信任的 HTTPS 反向代理／主機平台提供 TLS，限制直連應用程式端口；設定 HOST 與 PORT 符合平台需求，不可使用公開 HTTP。
- API 僅接受固定用途的 JSON，限制輸入大小與每分鐘呼叫次數（單程序）。公開服務仍需正式身分驗證、分散式配額、防濫用與部署安全審查。不要部署到可繞過登入的靜態網站。
- 發票會送往 Google Gemini 進行辨識；不要傳送未獲授權的機密或個資。
- 已公開過的金鑰不能藉由移除程式碼恢復安全；如曾部署含金鑰的前端或在歷史中提交金鑰，請於 Google AI Studio/Cloud Console 撤銷並替換舊金鑰，限制 API 使用與預算，查核既有使用量。

原始專案來源：[Google AI Studio](https://ai.studio/apps/drive/1BVUaIGuf4NoaxXjmkd5OXxLJLKJ-zgAM)。此版本保留現有 UI 及資料結構。
