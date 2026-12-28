# quiz-buzzer 接手紀錄

## 目標與使用情境

- 產品：**四區實體搶答鈴（Quiz Buzzer）**，本機 `v003 · Beta`。
- 使用情境：一支手機或平板平放桌面，2 / 3 / 4 位玩家圍坐四周各自面向自己的扇區進行派對／課堂搶答。
- 目標裝置：全裝置（行動觸控優先，桌面滑鼠與鍵盤 `A/L/Q/P`、`1–4`、`Space/Enter`、`?`、`Esc`、`Ctrl/⌘+S` 皆完整支援）。
- 必要硬體：觸控螢幕或滑鼠鍵盤；音效透過 Web Audio 離線合成；Screen Wake Lock 為選用增強（無靜音音訊循環）。

## 使用者已確認的偏好、專案例外及原因

- **一次性授權（2026-12-25）**：授權自主完成規格拍板、實作、驗收、單檔離線版、`git` 獨立儲存庫、`gh` 建立公開儲存庫 `peterkuo/quiz-buzzer`、Pages 部署（`v001 · Beta`）、投遞箱排入公開目錄 `webApps`（`--queue`）、以及收尾交接。
- **R053 分享按鈕歸類**：置於「？」說明頁頂端。原因：搶答鈴屬現場連拍型單機實體道具，主畫面須守住 80/20 極簡與最大化觸控面積，避免玩家搶答誤觸跳出分享選單。
- **四區幾何設計取捨**：採 **2×2 象限滿版矩形墊**（3 區為上 2 下 1、2 區為上下各 1），而非尖角對角線 X 切割。原因：直式手機 `390×844` 窄螢幕下 X 切割會讓左右兩區過窄難按且容易誤觸；象限分割觸控面積最大、對比清晰且無邊角死區。
- **捷徑與多份安裝評估**：不適用 Siri 捷徑與多份安裝（純派對即時工具，無多帳本長期紀錄需求）。
- **無聲音訊禁止**：絕對遵守，僅以 Web Audio 合成搶答短音與加分／重設提示音，背景切離時 `suspend()`、卸載時 `close()`；防休眠僅在「？」提供標準 Screen Wake Lock 開關。

## 檔案分工、資料保存、版本與快取機制

- `index.html`：主結構、英文預設文案、Open Graph meta、`v001 · Beta` + 純文字 `by TaiOne`、「？」設定與說明對話框、`feedback` 與公開清單連結。
- `style.css`：無印紙感 CSS Design Tokens、四色低彩度高對比配色（陶土、鼠尾草、岩藍、梅紫灰）、等寬不抖動排版、安全區 `--top-gap`、RWD 直橫向、`prefers-reduced-motion`。
- `audio.js`：Web Audio 四區專屬鈴聲合成（無外部音檔、無靜音循環、背景回收資源）。
- `app.js`：`pointerdown` + `performance.now()` 毫秒鎖定、120 ms 重設防誤觸保護、`+XXX ms` 落後顯示、計分與 Undo、二次確認清零、Wake Lock、鍵盤快捷鍵、18 語系、`localStorage`（`quiz-buzzer.state` / `quiz-buzzer.language`，`schemaVersion: 1` 安全 `try/catch` 包裝）、全域錯誤逃生出口。
- `locales.js`：完整 18 語系翻譯（含 RTL `ar` 與長字串 `de`）。
- `site.js` / `sw.js` / `download.js` / `versions.js` / `version.js`：`webapp-kit` 標準雙快取隔離（瀏覽器自動查版、安裝版手動更新）、GoatCounter 公開路徑 `/quiz-buzzer/` 統計、離線單檔下載、按需歷史版本。
- `tools/icons.mjs`：自製四象限＋中央搶答鈴圓環圖示生成器，產出 `icons/app-{180,192,512}.png`。

## 單檔離線版產生與驗收、授權和素材來源

- 單檔由 `node tools/offline.mjs` 產生至 `offline.html`（內嵌 `style.css`、`version.js`、`locales.js`、`audio.js`、`app.js` 與 MIT `LICENSE` 全文）。
- 外部連結白名單僅保留 `https://peterkuo.github.io/webApps/feedback/?...` 與說明頁底部的公開清單連結；零外部執行期 CDN。
- 授權與素材：100% 原創與 `webapp-kit` MIT 範本，詳見 [RIGHTS.md](RIGHTS.md)。

## 本次更新的通用偏好與範本同步狀態

- 2026-12-28 v003 依共用原文與本案定案核對，R227 r1（#3144）、R219 r3、R220 r2、R221 r2、R223 r3、R224 r2、R225 r1、R204 r3。[任務與能力矩陣](../tools/test-profile.json) 列 18 組軟體操作與 6 組待實機。沒有精確最佳化或可編輯分享草稿。屬同機聚會搶答，無對弈母版。反查未見直接引用，回合邏輯留本案。
- 讓答復原限同輪並同步播報，換輪撤掉舊回呼。加分及清分復原獨立，支援對話框內操作。比分在支援 Web Locks 的瀏覽器內按操作合併，偏好逐欄寫入。無 Web Locks 時僅建議單分頁。沒有將即時搶答輪次跨頁同步。
- 語言選單移至說明頂部，短橫向分欄，復原熱區至少 44px。離線網址按 URL 原值開啟，歷史版保留舊目錄連結相容。首次預覽已編 v003。無對外發布或目錄更新。

### 前版紀錄

- 查核日期：`2026-12-26`
- 依據：已完整閱讀 `webapp-kit` 的 `AGENTS.md`、`START.md`、`docs/TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md` 與 `template/`，並完成 `docs/REVIEW.md` Top 3 與關鍵 Bug 修繕。
- 套用版本：`v002`（頁首顯示 `v002 · Beta`，`version.js` 為 `const RELEASE = 'v002';`）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態

- `tools/directory-names.json`：18 語系名稱皆已填妥並通過 `validateDirectoryNames`。
- 公開目錄 `webApps` 與 Local 測試清單狀態：待發布步驟完成後更新（投遞箱模式 `--queue`）。

## 本機預覽、測試、建置及發布指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/state-test.mjs
node tools/preview.mjs
```

從 `C:\projects\webApp\webapp-kit` 執行靜態檢查與混沌煙霧測試：

```sh
node tools/stability-lint.mjs quiz-buzzer
node tools/stability-smoke.mjs quiz-buzzer
```

## GitHub 儲存庫、分支、Pages 來源、正式網址

- 擁有者／儲存庫：`peterkuo/quiz-buzzer`（Public）
- 分支與 Pages：`main` 根目錄
- 正式網址：`https://peterkuo.github.io/quiz-buzzer/`
- 發布狀態：v003 僅供本機驗收，獨立複驗與發布分開辦理。

## 已測項目與結果、實機待測項目

- 2026-12-28 v003 Chrome：同輪、換輪 0.5 秒與 4.8 秒及連續兩輪，含按鍵復原、換人數。兩頁 12 輪並行與另 36 輪正反序、同步、同區加分及重載，清分後送舊通知仍為零。一次等待畫面比分逾時，後續重跑及逐筆讀寫壓測未重現，獨立複驗須保留此情境。固定種子 100 輪、桌機至 4K、手機直橫與平板、德文、阿語、離線單檔與含中文空白路徑已測。下列實機項目仍待驗，模擬不計入。

- **自動化與靜態驗收（2026-12-26，`v002 · Beta` 依 `docs/REVIEW.md` 修繕後，全部通過）**：
  - **本輪修繕摘要（`v002`）**：
    1. 修正 2／3 區模式桌機數字鍵 `1–4` 依 `activeZones()` 動態對應（桌機鍵盤提示同步顯示 `A · 1` / `Q · 2` / `P · 3`），並修正滑鼠點擊按鈕後焦點殘留導致按 `Enter` 無法重設回合的 Bug；清除未使用的 `roundOpenAt` 死變數。
    2. 將低頻 `[2 | 3 | 4]` 人數切換移入「？」偏好設定頂端（防激戰誤觸並釋放手機中央控制條熱區 ≥ 44px）；升級 `+1` 點擊後直接加分並自動進入下一輪（附 Undo），並新增答錯改判給亞軍補答的 `→ {zone}` 轉移按鈕（附 Undo）。
    3. 修正 `#wakeLockToggle` 在不支援 `navigator.wakeLock` 或 `request()` 失敗時假打勾問題（自動禁用／取消勾選並顯示不支援提示），並將 `#wakeLockNote` 精簡為白話提醒；同步補齊 18 語系。
    4. 落實 R098 Top Layer Toast（`popover="manual"`），確保「？」對話框開啟時分享與清空分數 Undo 提示不被 backdrop 遮擋。
    5. 重建 `offline.html`（`v002`）。
  - `node --test tools/verify.mjs`：22/22 PASS（含新增 `countGroup` 移入 `helpDialog`、`popover="manual"` 與動態數字鍵映射驗證）。
  - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs quiz-buzzer`：PASS（0 error, 0 warn）。
  - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs quiz-buzzer`：PASS（5/5 gates）。
  - 無頭瀏覽器 CDP E2E 實測（0 錯誤）：2/3 人數字鍵對應、`Enter` 聚焦按鈕重設、亞軍補答轉移與 Undo、`+1` 自動進下一輪與 Undo、Top Layer Toast 於開啟 `helpDialog` 時可見、手機 `390×844` 中央條按鈕 ≥ 44px 且零水平溢位。
- **既有基線驗收（2026-12-25，`v001 · Beta`）**：
  - `node --test tools/verify.mjs`：21/21 PASS（18 語系、`directory-names.json`、單檔離線版白名單、`sw.js` 雙快取隔離、GoatCounter 路徑隔離、歷史索引、`audio.js` 零靜音循環、`v001 · Beta` + `by TaiOne`）。
  - `node tools/stability-lint.mjs quiz-buzzer`：PASS（0 error, 0 warn）。
  - `node tools/stability-smoke.mjs quiz-buzzer`：PASS（5/5 gates：clean-load、corrupt-storage、3 viewports overflow、offline-mode、rapid-clicks）。
  - 無頭瀏覽器核心互動 E2E（0 `console.error`、0 `pageerror`、0 失敗請求）：
    - 桌機 `1280×800`、手機直式 `390×844`、手機橫向 `844×390` 無水平溢位、觸控區 ≥ 44px。
    - 先按鎖定（`zone1` winner `rgb(255,255,255)` on `rgb(181,77,47)`）、後按不覆蓋且記錄 `+XXX ms`、連點勝者不亂變。
    - 主持人 `+1` 計分、Toast `Undo` 復原（且復原後立即重按不被防抖吞掉）、二次確認歸零與 `Undo`。
    - 重設後 `120 ms` 防誤觸冷卻攔截、`2 / 3 / 4` 區切換、`A/B/C/D` 標籤切換與 `localStorage` 重整還原。
    - 極端語系 `de` 長字串與 `ar` RTL（`dir="rtl"` 且版號署名維持 `dir="ltr"`）三視窗零溢位。
    - `file://` 直接實開 `offline.html` 核心互動與白名單外鏈正常。
    - 桌機與手機直式截圖目視確認：無雙重圖示、無重複加號、手機滿版無多餘底空白、亮燈純白字 crisp 清晰。
- 實機待測（後續轉正式版前補齊）：
  - iPhone / iPad Safari：靜音撥片行為、雙人／四人同時多點觸控靈敏度、主畫面獨立視窗與頂端安全區、離線重開。
  - Android Chrome：多點觸控、安裝版手動更新與 Wake Lock 保持螢幕恆亮。
  - Beta 轉正式版前須依規範通過 5 角色黑盒假人驗貨（Persona QA）。

## 已知限制與下一步

- iOS/Android 靜音模式或鎖屏可能靜音 Web Audio 鈴聲；本專案已在「？」明確提醒，且絕不使用無聲音訊循環防休眠。
- 發布後等待 `webApps` 專屬窗口執行 `directory-queue.mjs flush` 合併收錄公開目錄。
