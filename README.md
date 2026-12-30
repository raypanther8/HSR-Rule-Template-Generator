# 規則範本產生器（HSR Rule Template Generator）

用圖形介面為《崩壞：星穹鐵道》**星鐵編隊器**產生「規則範本」檔與更新後的索引檔，不必手寫 JSON。本專案是**獨立的 repo**，部署在自己的 GitHub Pages；資料則永遠從編隊器讀取。

## 資料如何保持同步

產生器不保存任何資料副本。每次開啟頁面時，瀏覽器會直接向**編隊器的 GitHub Pages** 讀取：

| 讀取內容 | 來源（編隊器網站內） |
|---|---|
| 角色清單（id、名稱、命途、屬性、星級、圖檔） | `data/characters.json` |
| 屬性與命途（key、圖示、順序） | `data/elements_and_paths.json` |
| 現有規則範本與索引 | `data/rule_template_index.json`、`data/rule_templates/*.json` |
| 角色、屬性、命途圖示 | `icons/…` |

所以只要你在編隊器 repo 更新資料並完成部署，產生器重新整理就會跟著更新。GitHub Pages 預設允許跨網站讀取檔案，因此不需要任何額外設定。

> 需求：編隊器必須已用 GitHub Pages 公開部署（私人網站或需登入的網站讀不到）。

## 第一次使用：設定資料來源

任選一種方式：

1. **直接開啟頁面**：第一次會跳出「設定資料來源」視窗，輸入編隊器網址（例如 `https://你的帳號.github.io/hsr-roster-team-builder/`，貼上含 `index.html` 的網址也可以）。網址會記在這個瀏覽器，之後不用再輸入；隨時可按頁面上的「變更」修改。
2. **改 `js/config.js` 的 `DEFAULT_BASE`**（建議）：填入編隊器網址後，所有人、所有裝置開啟都不需要再輸入。

網址錯誤或讀不到資料時，頁面會提示並請你重新輸入。

## 使用方式

1. 填寫「範本名稱」與「檔名」（以 `.json` 結尾，例如 `max-2-uses.json`），說明可留空。也可以從「載入現有範本」載入編隊器目前已有的範本來修改（可從下拉清單選擇，或直接輸入文字搜尋，清單只顯示名稱包含輸入字串的範本）。
2. 設定規則（與編隊器的「陣容規則設定」相同）：
   - 角色可重複使用的次數（或勾選「不限次數」）
   - 禁用屬性、禁用命途
   - 試用角色、不受禁用規則束縛的角色（從角色池挑選）
3. 下方即時產生兩份內容：
   - **範本檔**：屬性／命途以 `key`、角色以 `id` 記錄。
   - **索引檔**：依編隊器目前的 `rule_template_index.json` 加上新檔名（檔名已存在時會提示將覆蓋同名範本）。
4. 複製或下載這兩份內容，放進**編隊器的 repo**：
   - 範本檔 → `data/rule_templates/`
   - 索引檔 → 取代 `data/rule_template_index.json`

   提交到 GitHub 並等部署完成後，編隊器重新整理就能在範本選單看到新範本（可直接用 GitHub 網頁的 *Add file → Upload files*）。

名稱或檔名有誤時，複製與下載按鈕會停用並顯示原因（檔名不可含空白或 `/ \ : * ? " < > |`）。靜態網頁無法直接寫入 GitHub，所以最後放進 repo 的步驟需要手動完成。

## 部署

1. 把本資料夾內容推送到一個新的 GitHub Repository（`index.html` 在根目錄）。
2. Repository → **Settings → Pages**，Source 選 `Deploy from a branch`，Branch 選 `main`、資料夾 `/ (root)`。
3. 完成後即可由 `https://<帳號>.github.io/<repo>/` 開啟。

本機預覽請用靜態伺服器（ES Modules 無法用 `file://` 開啟），例如 `python3 -m http.server 8000`。資料來源也可以是本機的編隊器（例如 `http://localhost:8765/`），但需由會回傳 `Access-Control-Allow-Origin` 標頭的伺服器提供（GitHub Pages 本來就有）。

## 專案結構

```text
index.html          頁面
css/style.css       樣式（複製自編隊器 css/style.css，以保持相同外觀）
css/generator.css   此頁專用樣式
js/
├── config.js       DEFAULT_BASE：編隊器網址
├── data.js         從編隊器網站讀取資料（角色、屬性與命途、範本、索引）
├── combo.js        可輸入文字搜尋的下拉選單（複製自編隊器）
├── ui.js           規則編輯介面：角色卡、篩選列、角色挑選視窗、規則區渲染與操作
├── generator.js    頁面邏輯：資料來源、輸出（範本檔／索引檔）、複製與下載
├── storage.js      規則的預設值與驗證
├── filters.js      篩選與排序（複製自編隊器）
└── dom.js          DOM 小工具、Toast、對話框（複製自編隊器）
```

## 維護注意事項

資料會自動同步，但**程式碼與樣式是複本**，以下情況需要手動更新：

| 編隊器的變動 | 這裡需要做的事 |
|---|---|
| 更新角色、屬性與命途、範本、索引、圖檔 | **不用做**（自動同步） |
| 調整整體外觀（`css/style.css`） | 重新複製編隊器的 `css/style.css` 覆蓋本專案的同名檔 |
| 規則範本格式或 `rules` 欄位變更 | 更新 `js/ui.js`（規則區）、`js/data.js`（讀取範本）、`js/storage.js`（驗證）與 `js/generator.js`（輸出） |
| `data/` 的資料夾位置或檔名變更 | 更新 `js/data.js` 與 `js/generator.js` 中的路徑 |
